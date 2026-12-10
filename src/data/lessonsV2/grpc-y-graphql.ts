import type { Lesson } from '../types'

/**
 * Módulo 02 · Comunicación — reescritura v2 de `grpc-y-graphql` (orden 20, después de `rest-y-http`).
 * Se apoya en REST, códigos de estado, Cache-Control y ETag. La puerta de entrada única (API Gateway) y el
 * versionado los enseña `api-gateway-versionado` (orden 35): aquí solo se anuncian. Tiempo real → lección siguiente.
 * Fuentes: ver `references` (visibles para el alumno).
 * Simulador: el costo de CPU por protocolo es un MODELO DIDÁCTICO (src/engine/simulator.ts), no un benchmark.
 */
const lesson: Lesson = {
  id: 'grpc-y-graphql',
  moduleId: '02-comunicacion',
  levelId: 1,
  orderInModule: 20,
  template: 'v2',
  title: 'RPC, gRPC y GraphQL',
  summary:
    'Cuando REST se queda corto: GraphQL para que cada pantalla pida exactamente lo que necesita (y el problema N+1 que trae), gRPC con Protobuf para que tus servicios conversen en binario con un contrato estricto, y cómo elegir, incluso en el navegador.',
  durationMin: 12,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['rest-y-http'],
  introducesTerms: ['over-fetching', 'under-fetching', 'GraphQL', 'Resolver de GraphQL', 'Problema N+1', 'gRPC', 'Protobuf'],
  relatedChallengeIds: ['reto-chat-movil'],
  youWillLearn: [
    'Qué son el over-fetching y el under-fetching y cuánto cuestan en una red móvil',
    'Cómo funciona GraphQL: esquema, consultas a medida y resolvers',
    'Por qué aparece el problema N+1 en GraphQL y cómo lo resuelve el agrupamiento (DataLoader)',
    'Qué aportan gRPC y Protobuf: contrato .proto, binario compacto, HTTP/2 y streaming',
    'Cuándo elegir REST, GraphQL o gRPC, y por qué gRPC en el navegador necesita gRPC-Web y un proxy',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 1150,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Pedidos llama a Pagos 1,150 veces por segundo',
    goalText:
      'Es tráfico interno entre dos servicios tuyos. Sin agregar réplicas (máximo 2) y sin bajar el tráfico, logra CPU de la API por debajo de 65% y latencia p95 por debajo de 80 ms.',
    hint: 'Entre servicios internos no hay pantallas que armar: elige el protocolo con contrato binario sobre HTTP/2. Ojo: GraphQL resuelve otro problema y aquí cuesta más CPU.',
    initialSim: { scenarioKind: 'general', qps: 1150, replicas: 2, cacheEnabled: true, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { protocol: 'gRPC' },
    evaluate: (p, res) => ({
      passed: p.protocol === 'gRPC' && p.replicas <= 2 && p.qps >= 1150 && res.apiCpuPct < 65 && res.p95LatencyMs < 80,
      progressText: `Protocolo: ${p.protocol} · Réplicas: ${p.replicas} (máx. 2) · CPU API: ${res.apiCpuPct}% (meta < 65) · p95: ${res.p95LatencyMs} ms (meta < 80)`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'proto-1',
      shortTitle: 'El límite de REST',
      tag: 'PROBLEMA',
      title: 'Demasiados datos o demasiados viajes',
      paragraphs: [
        'Con REST ya armaste la API de la app de comida. Ahora llega una pantalla incómoda: «Mi perfil» necesita el nombre del usuario y el total de sus últimos 3 pedidos. Con una API REST pensada para la web, GET /usuarios/7 devuelve 40 campos (dirección, preferencias, fecha de alta…) y la pantalla usa 1. Eso es over-fetching: descargar de más.',
        'Además, GET /usuarios/7 no trae los pedidos: hay que llamar a GET /usuarios/7/pedidos, que devuelve los 50 pedidos completos para mostrar 3. Que una llamada no alcance y obligue a hacer otra es under-fetching. Y si la segunda depende de la respuesta de la primera, los viajes van en fila, uno detrás del otro.',
        'Cuenta rápida: si cada viaje de ida y vuelta por la red móvil tarda t milisegundos, 3 viajes en fila cuestan 3 × t solo esperando. Con t = 100 ms (supuesto de ejemplo, no una medición), son 300 ms antes de pintar la pantalla, más los bytes de sobra que paga el plan de datos del usuario.',
      ],
      why: 'En 2012 Facebook reconstruía sus apps móviles nativas y el News Feed necesitaba una API de datos. El equipo evaluó recursos REST y le frustró la distancia entre los datos que la app necesitaba y las consultas que el servidor obligaba a hacer (Facebook Engineering, 2015). De esa frustración nació GraphQL, que verás en el paso siguiente.',
      hudPills: [
        { label: 'Viajes', value: '3 en fila', tone: 'coral' },
        { label: 'Campos usados', value: '1 de 40', tone: 'amber' },
      ],
      diagramNote: 'La app hace tres llamadas y descarga mucho más de lo que muestra',
      changedNodeIds: ['api'],
      simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'REST' },
      nodes: [
        {
          id: 'client',
          label: 'App Móvil',
          sublabel: 'Red 4G',
          kind: 'client',
          x: 155,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Necesita 4 datos para una pantalla, pero la API la obliga a hacer 3 viajes y bajar decenas de campos.',
            analogy: 'Pedir el menú completo de 40 páginas para saber solo el precio del café.',
          },
        },
        {
          id: 'api',
          label: 'API REST',
          sublabel: '/usuarios + /pedidos',
          kind: 'api',
          x: 515,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: '3 VIAJES',
          inspector: {
            role: 'Devuelve recursos completos, pensados para otra pantalla: sobra mucho y falta algo.',
            samplePayload: 'GET /usuarios/7 → 40 campos · GET /usuarios/7/pedidos → 50 pedidos',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '3 × GET' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: 'JSON de sobra' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 820, dwellMs: 240 },
        { edgeId: 'e2', durationMs: 920, dwellMs: 360 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-2',
      shortTitle: 'GraphQL',
      tag: 'SOLUCIÓN',
      title: 'GraphQL: el cliente describe la forma de la respuesta',
      paragraphs: [
        'GraphQL le da la vuelta al problema. El servidor publica un esquema, un catálogo de tipos (Usuario, Pedido) con sus campos, y el cliente envía una consulta con la forma exacta que quiere: { usuario(id: 7) { nombre pedidos(ultimos: 3) { total } } }. Todo va a un solo endpoint, normalmente POST /graphql.',
        'La respuesta tiene la misma forma que la consulta: el nombre y 3 totales, nada más, en un solo viaje. Como el esquema tiene tipos, el servidor rechaza una consulta que pide un campo inexistente antes de ejecutarla, y los editores pueden autocompletar las consultas mientras las escribes.',
        'Facebook publicó GraphQL en 2015 y desde 2018 lo cuida la GraphQL Foundation, dentro de la Linux Foundation. La especificación vigente es la edición de septiembre de 2025, la primera desde la de octubre de 2021 (graphql.org).',
      ],
      why: 'Al anunciar su API en GraphQL (septiembre de 2016), GitHub explicó sus motivos: armar la vista completa de un recurso a veces exigía dos o tres llamadas REST, las respuestas mandaban datos de sobra y aun así les faltaba lo que el cliente necesitaba, y su API REST generaba más del 60% de las peticiones a sus bases de datos. Pedir la forma exacta atacaba esas quejas.',
      whatChanged: [
        { type: '+', text: 'Un solo endpoint /graphql con consultas a medida' },
        { type: '+', text: 'Esquema con tipos: el contrato entre frontend y backend' },
        { type: '-', text: 'Varios viajes en fila desde el celular' },
      ],
      hudPills: [
        { label: 'Viajes', value: '1 sola petición', tone: 'olive' },
        { label: 'Ideal para', value: 'Varias pantallas y apps', tone: 'lavender' },
      ],
      diagramNote: 'Una sola consulta llega al servidor GraphQL, que pide el nombre a Usuarios y los totales a Pedidos y arma una respuesta exacta',
      changedNodeIds: ['api'],
      simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'GraphQL' },
      nodes: [
        { id: 'client', label: 'App Móvil', sublabel: 'Consulta exacta', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servidor GraphQL',
          sublabel: 'POST /graphql',
          kind: 'api',
          x: 375,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          badge: '1 VIAJE',
          inspector: {
            role: 'Valida la consulta contra el esquema y arma una respuesta con exactamente los campos pedidos.',
            analogy: 'Un mesero que anota tu pedido exacto y va él mismo a la cocina y a la barra, en vez de mandarte a ti.',
            samplePayload: '{ usuario(id: 7) { nombre pedidos(ultimos: 3) { total } } }',
          },
        },
        { id: 's1', label: 'Svc Usuarios', sublabel: 'Nombre', kind: 'service', x: 625, y: 125, tone: 'blue', status: 'normal' },
        { id: 's2', label: 'Svc Pedidos', sublabel: 'Últimos 3', kind: 'service', x: 625, y: 315, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1 consulta' },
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
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-3',
      shortTitle: 'Problema N+1',
      tag: 'TÉCNICA',
      title: 'Resolvers y el problema N+1: el costo escondido de GraphQL',
      paragraphs: [
        '¿Cómo arma el servidor esa respuesta a medida? Cada campo del esquema tiene un resolver de GraphQL: una pequeña función que sabe conseguir ese dato. El servidor recorre la consulta y llama al resolver de cada campo pedido. Es muy flexible, pero cada resolver trabaja por su cuenta, sin saber qué piden los demás.',
        'Ahí aparece el problema N+1. La consulta { resenas(primeras: 10) { texto producto { nombre } } } hace 1 consulta a la base de datos para traer 10 reseñas y luego el resolver de producto corre 10 veces, una por reseña: 1 + 10 = 11 viajes. Con 100 reseñas son 101, cuando bastaban 2 (documentación de Apollo GraphQL).',
        'La solución estándar es agrupar con el patrón DataLoader. Cada resolver, en vez de consultar al instante, anota el id que necesita; cuando todos terminaron de anotar, DataLoader hace una sola consulta con todos los ids juntos (WHERE id IN (…)). De 101 viajes pasas a 2. Apollo recomienda usarlo en todos los resolvers.',
      ],
      why: 'Facebook chocó con este problema antes que GraphQL: en 2010 Nick Schrock creó una API interna llamada Loader para unificar el acceso a los muchos almacenes clave-valor de la empresa. DataLoader, que Facebook publicó como código abierto, es una versión de esa API (repositorio graphql/dataloader). Agrupar pedidos no es un truco opcional: es lo que permite que los resolvers escalen.',
      commonMistake:
        'Probar en desarrollo con 3 reseñas y no notar nada: 4 consultas son rápidas. En producción la lista tiene 500 elementos y una sola pantalla dispara 501 consultas. Mide cuántas consultas a la base de datos genera cada petición, no solo cuánto tarda.',
      whenNotToUse:
        'GraphQL sobra si tienes un solo cliente con pantallas que calzan con tus recursos: REST es más simple. Además, como todo viaja por POST al mismo endpoint, la caché HTTP por URL (Cache-Control, ETag) ya no ayuda igual, y un cliente puede enviar consultas carísimas: limita la profundidad y el costo de cada consulta.',
      hudPills: [
        { label: 'Sin agrupar', value: '1 + N consultas', tone: 'coral' },
        { label: 'Con DataLoader', value: '2 consultas', tone: 'olive' },
      ],
      diagramNote: 'Una consulta del cliente se convierte en 11 consultas a la base de datos porque cada resolver pide su producto por separado',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'App', sublabel: '10 reseñas + producto', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servidor GraphQL',
          sublabel: 'Resolver por reseña',
          kind: 'api',
          x: 385,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'N+1',
          inspector: {
            role: 'Llama al resolver de producto una vez por reseña: 1 consulta para la lista y 10 más para los productos.',
            analogy: 'Ir al supermercado 10 veces, una por ingrediente, en vez de llevar la lista completa en un viaje.',
            samplePayload: 'SELECT * FROM productos WHERE id = 3;  … ×10',
          },
        },
        {
          id: 'db',
          label: 'Base de Datos',
          sublabel: '11 SELECT',
          kind: 'db',
          x: 655,
          y: 220,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Recibe una consulta por cada elemento de la lista; con agrupamiento recibiría solo dos.',
            samplePayload: 'Con DataLoader: SELECT * FROM productos WHERE id IN (3, 8, 12, …);',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1 consulta' },
        { id: 'e2', from: 'api', to: 'db', type: 'error', label: '1 + 10 SELECT' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: 'Lenta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 720, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 820, dwellMs: 320, burst: 'fail' },
        { edgeId: 'e3', durationMs: 720, dwellMs: 360 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-4',
      shortTitle: 'gRPC y Protobuf',
      tag: 'TÉCNICA',
      title: 'gRPC y Protobuf: un contrato que genera el código',
      paragraphs: [
        'Ahora mira hacia adentro: el servicio de Pedidos llama al de Pagos miles de veces por segundo. No hay pantallas que armar; importa que cada llamada sea barata y que ambos lados estén de acuerdo en el formato. gRPC es un sistema de RPC (llamada a procedimiento remoto): llamas a una función de otro servidor como si fuera local, pagos.Cobrar(pedido).',
        'El contrato se escribe primero, en un archivo .proto con Protobuf (Protocol Buffers): declaras el servicio, rpc Cobrar(CobroRequest) returns (CobroResponse), y cada mensaje con campos tipados y numerados, int64 monto = 1; string moneda = 2. Una herramienta genera desde ese archivo el código del cliente y del servidor en varios lenguajes.',
        'Por el cable viaja binario compacto: en vez del texto "monto": 1500, viaja el número del campo y el valor codificado, sin repetir nombres. Ocupa menos y la CPU no tiene que interpretar texto. El precio: no lo puedes leer a simple vista; para depurar necesitas el .proto y herramientas como grpcurl.',
      ],
      why: 'Google conectaba sus enormes cantidades de microservicios con un sistema interno de RPC llamado Stubby. En 2015 decidió construir su sucesor como código abierto y así nació gRPC (grpc.io, «About gRPC»), anunciado en febrero de 2015 como un framework de RPC sobre HTTP/2.',
      commonMistake:
        'Reutilizar o cambiar el número de un campo del .proto («el 2 ya no se usa, lo aprovecho para otra cosa»). Los clientes viejos siguen leyendo el campo 2 con el significado anterior y entienden un dato equivocado. Un número usado queda reservado para siempre; para algo nuevo, número nuevo.',
      callout: {
        kind: 'warning',
        title: 'Binario no es cifrado',
        text: 'Protobuf solo es compacto: cualquiera que capture el tráfico puede decodificarlo. Las llamadas gRPC entre servicios también viajan con TLS.',
      },
      hudPills: [
        { label: 'Contrato', value: 'Archivo .proto', tone: 'blue' },
        { label: 'Formato', value: 'Protobuf binario', tone: 'olive' },
      ],
      diagramNote: 'El mismo archivo .proto genera el código de ambos servicios; luego Pedidos llama a Cobrar() en Pagos con un mensaje binario',
      changedNodeIds: ['proto'],
      nodes: [
        {
          id: 'proto',
          label: 'pagos.proto',
          sublabel: 'Contrato compartido',
          kind: 'storage',
          x: 360,
          y: 110,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Define el servicio y los mensajes; de aquí se genera el código de cliente y servidor.',
            analogy: 'El plano de un enchufe: si ambos lados lo fabrican desde el mismo plano, siempre encajan.',
            samplePayload: 'service Pagos { rpc Cobrar(CobroRequest) returns (CobroResponse); }',
          },
        },
        { id: 's1', label: 'Svc Pedidos', sublabel: 'Cliente gRPC', kind: 'service', x: 175, y: 300, tone: 'blue', status: 'normal' },
        {
          id: 's2',
          label: 'Svc Pagos',
          sublabel: 'Servidor gRPC',
          kind: 'service',
          x: 560,
          y: 300,
          tone: 'olive',
          status: 'normal',
          inspector: {
            role: 'Implementa Cobrar() con el código generado desde el mismo .proto que usa Pedidos.',
            samplePayload: 'CobroRequest { monto: 1500, moneda: "MXN" } (en binario)',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'proto', to: 's1', type: 'event', label: 'Genera', dashed: true },
        { id: 'e2', from: 'proto', to: 's2', type: 'event', label: 'Genera', dashed: true },
        { id: 'e3', from: 's1', to: 's2', type: 'request', label: 'Cobrar()' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-5',
      shortTitle: 'HTTP/2 y streaming',
      tag: 'TÉCNICA',
      title: 'HTTP/2, cuatro tipos de llamada y plazos',
      paragraphs: [
        'gRPC viaja sobre HTTP/2, que permite muchas llamadas a la vez por una sola conexión (multiplexación), comprime las cabeceras y controla el flujo para que un lado no inunde al otro (anuncio de Google, 2015). Para un servicio que hace miles de llamadas por segundo, no abrir conexiones nuevas a cada rato ahorra tiempo y CPU.',
        'Y no todo es pregunta-respuesta. gRPC define cuatro tipos de llamada (grpc.io): unaria (1 petición, 1 respuesta); streaming del servidor (1 petición, muchas respuestas, como el avance de un reporte largo); streaming del cliente (muchos envíos, 1 respuesta, como subir lecturas de un sensor); y bidireccional (ambos envían cuando quieren).',
        'Además, el cliente declara un plazo (deadline): cuánto está dispuesto a esperar. Si Pagos no responde en, por ejemplo, 300 ms, la llamada se cancela en ambos lados en vez de dejar a todos esperando. Prueba en el simulador: cambia de REST a gRPC y mira bajar la CPU de la API (es un modelo didáctico, no una medición).',
      ],
      why: 'En HTTP/1.1, en la práctica cada conexión atiende una petición a la vez, así que los navegadores abrían varias conexiones por servidor y aun así hacían fila. Google probó en 2009 un protocolo experimental, SPDY, que mezclaba muchas peticiones en una sola conexión; sirvió de base para HTTP/2 (RFC 7540, 2015). gRPC nació ese mismo año apoyado en HTTP/2 para no reinventar ese transporte.',
      hudPills: [
        { label: 'Transporte', value: 'HTTP/2 multiplexado', tone: 'blue' },
        { label: 'Tipos de llamada', value: '4', tone: 'olive' },
      ],
      diagramNote: 'Varias llamadas comparten una conexión y Pagos devuelve un flujo de respuestas en vez de una sola',
      changedNodeIds: ['s2'],
      simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'gRPC' },
      nodes: [
        { id: 's1', label: 'Svc Pedidos', sublabel: 'Cliente gRPC', kind: 'service', x: 175, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 's2',
          label: 'Svc Pagos',
          sublabel: 'Servidor gRPC',
          kind: 'service',
          x: 545,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'BINARIO',
          inspector: {
            role: 'Atiende varias llamadas por la misma conexión HTTP/2 y puede responder con un flujo de mensajes.',
            analogy: 'Una sola línea telefónica por la que pasan varias conversaciones a la vez sin cruzarse.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 's1', to: 's2', type: 'request', label: '3 llamadas · 1 conexión' },
        { id: 'e2', from: 's2', to: 's1', type: 'event', label: 'Flujo de respuestas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 680, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-6',
      shortTitle: 'Cómo elegir',
      tag: 'CLAVE',
      title: '¿REST, GraphQL o gRPC? Y el caso del navegador',
      paragraphs: [
        'Elige por quién llama. Para una API pública o un CRUD que consumen terceros, REST: todos saben usarlo y la caché HTTP funciona. Para varias pantallas (web y móvil) que combinan muchos datos, GraphQL. Para llamadas internas y frecuentes entre servicios tuyos, gRPC: contrato estricto, binario y streaming.',
        '¿Y gRPC directo desde el navegador? No se puede: los navegadores no dan acceso a las tramas de HTTP/2 ni permiten forzar su uso, así que el protocolo no puede implementarse ahí (blog de gRPC, «The state of gRPC in the browser», 2019). Existe gRPC-Web: el navegador hace peticiones HTTP normales y un proxy, como Envoy, las traduce a gRPC.',
        'gRPC-Web tiene límites: admite llamadas unarias y streaming del servidor, pero no streaming del cliente ni bidireccional. Por eso el patrón más común es mixto: REST o GraphQL hacia afuera, para navegadores y apps, y gRPC por dentro, entre servicios. Cómo ordenar esa puerta de entrada lo verás más adelante en este módulo.',
      ],
      why: 'Google resolvió este dilema en casa: su guía de diseño de APIs, usada internamente desde 2014, define cada API una sola vez en Protocol Buffers y la sirve por gRPC, mientras una capa traduce peticiones JSON sobre HTTP para quien no puede usar gRPC. Y gRPC-Web llegó a versión estable en octubre de 2018 (blog de gRPC) para cubrir el hueco del navegador.',
      whenNotToUse:
        'No uses gRPC para una API pública que consumen navegadores o empresas externas: los obligas a generar código desde tu .proto, a montar un proxy y a depurar binario. Y no pongas GraphQL entre dos servicios internos que siempre piden lo mismo: pagas su flexibilidad sin usarla.',
      infoCard: {
        title: 'Elige por quién llama',
        rows: [
          { label: 'Terceros / API pública', value: 'REST', highlight: 'good' },
          { label: 'Muchas pantallas distintas', value: 'GraphQL', highlight: 'good' },
          { label: 'Servicio ↔ servicio', value: 'gRPC', highlight: 'good' },
          { label: 'gRPC desde el navegador', value: 'Solo gRPC-Web + proxy', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Navegador', value: 'gRPC-Web + proxy', tone: 'amber' },
        { label: 'Por dentro', value: 'gRPC nativo', tone: 'blue' },
      ],
      diagramNote: 'El navegador habla gRPC-Web; el proxy lo traduce a gRPC nativo sobre HTTP/2 hacia el servicio',
      changedNodeIds: ['proxy'],
      nodes: [
        { id: 'client', label: 'Navegador', sublabel: 'gRPC-Web', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'proxy',
          label: 'Proxy Envoy',
          sublabel: 'Traduce',
          kind: 'lb',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Recibe peticiones HTTP normales del navegador y las convierte en llamadas gRPC sobre HTTP/2.',
            analogy: 'Un intérprete en la frontera: tú hablas el idioma que conoces y él lo traduce al del otro lado.',
          },
        },
        { id: 'svc', label: 'Svc Pedidos', sublabel: 'Servidor gRPC', kind: 'service', x: 650, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'proxy', type: 'request', label: 'gRPC-Web' },
        { id: 'e2', from: 'proxy', to: 'svc', type: 'request', label: 'gRPC nativo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 720, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 720, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'proto-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: no hay ganador absoluto',
      paragraphs: [
        'Empieza con REST, que es lo más simple. Usa GraphQL cuando muchas pantallas sufran over-fetching y under-fetching (y agrupa para evitar el problema N+1). Usa gRPC para el tráfico interno entre servicios, recordando que el navegador solo llega con gRPC-Web y un proxy.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes elegir cómo pide sus datos cada pantalla. Pero en todos estos estilos el cliente habla primero: pregunta y espera. Lo que falta es el caso contrario: la noticia nace en la cocina («tu pedido está listo») y la app tiene que enterarse al instante, sin preguntar a cada rato.',
      },
      recapTable: {
        headers: ['Opción', 'Mejor uso', 'Punto fuerte', 'Cuidado con', 'Fuente'],
        rows: [
          ['REST', 'APIs públicas, CRUD', 'Universal; caché HTTP con Cache-Control y ETag', 'Datos de más o de menos en pantallas complejas', 'RFC 9110 (2022)'],
          ['GraphQL', 'Varias pantallas con datos anidados', 'Pide exactamente lo necesario en 1 viaje; esquema con tipos', 'Problema N+1 (usa DataLoader), caché HTTP difícil, consultas caras', 'Especificación GraphQL, sept. 2025; Apollo Docs; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 3'],
          ['gRPC', 'Llamadas internas entre servicios', 'Contrato .proto, binario, HTTP/2, 4 tipos de llamada, plazos', 'No es legible; en el navegador solo con gRPC-Web + proxy', 'grpc.io; Google Developers Blog (2015); blog de gRPC (2019); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 5'],
        ],
      },
      hudPills: [
        { label: 'Por defecto', value: 'REST', tone: 'olive' },
        { label: 'Interno', value: 'gRPC', tone: 'blue' },
      ],
      nodes: [
        { id: 'client', label: 'Web / Móvil', sublabel: 'REST / GraphQL', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'lb', label: 'Puerta de entrada', sublabel: 'Traduce y enruta', kind: 'lb', x: 380, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'api', label: 'Servicios', sublabel: 'gRPC interno', kind: 'service', x: 630, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'REST / GraphQL' },
        { id: 'e2', from: 'lb', to: 'api', type: 'event', label: 'gRPC' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
  ],
  references: [
    { title: 'GraphQL: A data query language', publisher: 'Facebook Engineering (L. Byron)', year: 2015, url: 'https://engineering.fb.com/2015/09/14/core-infra/graphql-a-data-query-language/', confidence: 'media', note: 'Origen de GraphQL en 2012, al rehacer las apps móviles y el News Feed.' },
    { title: 'Announcing the September 2025 Edition of the GraphQL Specification', publisher: 'GraphQL Foundation', year: 2025, url: 'https://graphql.org/blog/2025-09-08-september-edition/', confidence: 'alta', note: 'Edición vigente de la especificación, la primera desde octubre de 2021.' },
    { title: 'Handling the N+1 Problem', publisher: 'Apollo GraphQL Docs', year: 2026, url: 'https://www.apollographql.com/docs/graphos/schema-design/guides/handling-n-plus-one', confidence: 'media', note: 'Ejemplo topReviews(first: 10) y DataLoader como solución al N+1.' },
    { title: 'About gRPC', publisher: 'gRPC Authors (grpc.io)', year: 2026, url: 'https://grpc.io/about/', confidence: 'alta', note: 'Stubby en Google y su sucesor de código abierto en 2015.' },
    { title: 'Core concepts, architecture and lifecycle', publisher: 'gRPC Authors (grpc.io)', year: 2026, url: 'https://grpc.io/docs/what-is-grpc/core-concepts/', confidence: 'alta', note: 'Protobuf, RPC unaria y de streaming, deadlines y metadata.' },
    { title: 'The state of gRPC in the browser', publisher: 'gRPC blog (J. Brandhorst)', year: 2019, url: 'https://grpc.io/blog/state-of-grpc-web/', confidence: 'media', note: 'gRPC-Web necesita un proxy y solo admite RPC unaria y streaming del servidor.' },
  ],
}

export default lesson
