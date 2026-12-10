import type { Lesson } from '../types'

/**
 * Módulo 02 · Comunicación — reescritura v2 de «Red Moderna: HTTP/3 (QUIC) y Edge Computing».
 * Va después de `api-gateway-versionado` (orden 35) y cierra el módulo 02.
 * Fuentes: ver `references` (visibles para el alumno).
 * Cálculo propio: luz en fibra ≈ 200,000 km/s; Lima–Virginia ≈ 5,700 km en línea recta (≈ 57 ms de RTT mínimo).
 */
const lesson: Lesson = {
  id: 'red-moderna-http3-edge',
  moduleId: '02-comunicacion',
  levelId: 1,
  orderInModule: 40,
  template: 'v2',
  title: 'Red moderna: HTTP/3 (QUIC), CDN y edge computing',
  summary:
    'Por qué un solo paquete perdido puede frenar todas tus peticiones en HTTP/2, cómo QUIC y HTTP/3 lo evitan y sobreviven al cambio de Wi-Fi a 4G, y cuándo una CDN o el Edge acercan la respuesta al usuario… y cuándo la alejan.',
  durationMin: 12,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion', 'rest-y-http'],
  introducesTerms: ['Head-of-line blocking', 'QUIC', '0-RTT', 'Migración de conexión', 'CDN', 'Edge'],
  relatedChallengeIds: ['reto-chat-movil'],
  youWillLearn: [
    'Qué es el head-of-line blocking y por qué HTTP/2 sobre TCP lo sigue sufriendo en redes móviles',
    'Cómo QUIC (HTTP/3) separa los flujos, acorta el saludo inicial y mantiene la conexión al cambiar de red',
    'Qué riesgo trae 0-RTT y qué dicen las cifras reales de adopción (con fuente y año)',
    'Qué conviene ejecutar en una CDN o en el Edge y qué conviene dejar junto a la base de datos',
    'Cuándo elegir HTTP/1.1, HTTP/2 o HTTP/3',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 900,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'gRPC',
  },
  mission: {
    title: 'Mini-misión: Latencia móvil por debajo de 75 ms',
    goalText:
      'Llegan 1,100 QPS desde apps móviles. Sin bajar el tráfico, logra una latencia p95 menor a 75 ms con 0% de errores.',
    hint: 'Lo que es igual para todos conviene servirlo cerca y desde memoria (en el simulador, activa la Caché). Después revisa si el origen tiene margen: una réplica más o un protocolo más liviano.',
    initialSim: {
      scenarioKind: 'general',
      qps: 1100,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { cacheEnabled: true, replicas: 3 },
    evaluate: (p, res) => ({
      passed: p.qps >= 1100 && p.cacheEnabled && res.p95LatencyMs < 75 && res.errorRatePct === 0,
      progressText: `Caché: ${p.cacheEnabled ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms (meta < 75 ms) · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    {
      id: 'h3-1',
      shortTitle: 'De HTTP/1.1 a HTTP/2',
      tag: 'CONTEXTO',
      title: 'Muchas peticiones por una sola conexión',
      paragraphs: [
        'Tu API ya habla claro y evoluciona sin romper a nadie; falta el camino por donde viaja. Abres la app de comida en el bus. En un segundo pide el menú, tu foto de perfil, 20 íconos de platos y tus últimos pedidos. Cada pieza es una petición HTTP, y todas viajan dentro de una conexión TCP: el protocolo que garantiza que los bytes lleguen completos y en orden.',
        'Con HTTP/1.1, cada conexión atiende una petición a la vez: si la primera es lenta, las demás esperan detrás. Los navegadores lo disimulaban abriendo varias conexiones en paralelo, y cada una exigía su propio saludo inicial.',
        'HTTP/2 (RFC 7540 de 2015, hoy RFC 9113 de 2022) cambió el juego: corta cada respuesta en trozos marcados con el número de su flujo y los intercala en UNA sola conexión. A eso se le llama multiplexar, como varios carriles de autos que comparten un mismo túnel.',
      ],
      why: 'Una página moderna pide decenas de recursos. Abrir una conexión por recurso multiplicaba los saludos iniciales y la memoria que el servidor gasta por conexión. HTTP/2 nació para reutilizar una sola conexión sin que una respuesta lenta bloqueara a las demás dentro de HTTP.',
      hudPills: [
        { label: 'HTTP/1.1', value: '1 petición a la vez', tone: 'amber' },
        { label: 'HTTP/2', value: 'Flujos intercalados', tone: 'olive' },
      ],
      changedNodeIds: ['server'],
      nodes: [
        {
          id: 'mobile',
          label: 'App de comida',
          sublabel: 'Menú + foto + íconos',
          kind: 'client',
          x: 150,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Pide varios recursos casi al mismo tiempo al abrir la pantalla.',
            samplePayload: 'GET /menu · GET /foto.webp · GET /iconos.svg',
          },
        },
        {
          id: 'server',
          label: 'Servidor HTTP/2',
          sublabel: '1 conexión TCP',
          kind: 'api',
          x: 580,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'HTTP/2',
          inspector: {
            role: 'Responde todos los flujos por la misma conexión, intercalando trozos.',
            analogy: 'Varios carriles de autos que comparten un único túnel.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'mobile', to: 'server', type: 'request', label: '3 flujos' },
        { id: 'e2', from: 'server', to: 'mobile', type: 'response', label: 'Trozos intercalados' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'h3-2',
      shortTitle: 'Head-of-line blocking',
      tag: 'PROBLEMA',
      title: 'Un paquete perdido frena a todos los flujos',
      paragraphs: [
        'HTTP/2 quitó la fila dentro de HTTP, pero la movió a TCP. TCP entrega los bytes estrictamente en orden: si se pierde un paquete de la foto, los trozos del menú que ya llegaron esperan en memoria hasta que se retransmita. A esto se le llama head-of-line blocking: el primero de la fila bloquea a todos los de atrás.',
        'El RFC 9114 (2022) lo dice sin rodeos: con HTTP/2 sobre TCP, un paquete perdido o desordenado hace que todas las transacciones activas sufran una pausa, incluso las que ese paquete no tocaba. En una red móvil con pérdidas, esa pausa se nota.',
        'Hay un segundo dolor: una conexión TCP se identifica por la IP y el puerto de ambos extremos. Si pasas del Wi-Fi de tu casa a 4G, tu IP cambia, la conexión muere y hay que repetir los saludos desde cero.',
      ],
      why: 'TCP se diseñó (RFC 793, 1981) para una sola conversación: un flujo de bytes en orden entre dos direcciones fijas. Nadie imaginaba entonces decenas de descargas independientes compartiendo una conexión, ni computadoras que cambian de red mientras caminas. HTTP/2 heredó esas dos suposiciones, y por eso el problema no se puede arreglar desde HTTP: está en el transporte que va debajo.',
      commonMistake: 'Creer que HTTP/2 eliminó el bloqueo por completo. Lo quitó de la capa HTTP, pero mientras viaje sobre TCP un solo paquete perdido sigue frenando todos los flujos de esa conexión. Con mucha pérdida de paquetes, la ventaja de multiplexar se reduce.',
      callout: {
        kind: 'warning',
        title: 'La fila del supermercado',
        text: 'Si el cliente de adelante no encuentra su tarjeta, toda la fila espera, aunque tú solo lleves una botella de agua.',
      },
      hudPills: [
        { label: 'Paquete perdido', value: '1 de la foto', tone: 'coral' },
        { label: 'Efecto TCP', value: 'Todos los flujos esperan', tone: 'coral' },
      ],
      changedNodeIds: ['net'],
      nodes: [
        { id: 'mobile', label: 'App móvil', sublabel: 'Wi-Fi ↔ 4G', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'net',
          label: 'Red 4G',
          sublabel: 'Pierde 1 paquete',
          kind: 'service',
          x: 380,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'PÉRDIDA',
          inspector: {
            role: 'Tramo de red inestable: algunos paquetes se pierden y TCP debe retransmitirlos.',
            analogy: 'Un túnel con un auto detenido: nadie pasa hasta que lo retiran.',
          },
        },
        { id: 'server', label: 'Servidor HTTP/2', sublabel: 'Sobre TCP', kind: 'api', x: 640, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'server', to: 'net', type: 'response', label: 'Menú + foto' },
        { id: 'e2', from: 'net', to: 'mobile', type: 'error', label: 'Todo en pausa' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 800, dwellMs: 380, burst: 'fail' },
      ],
    },
    {
      id: 'h3-3',
      shortTitle: 'QUIC y HTTP/3',
      tag: 'TÉCNICA',
      title: 'QUIC: carriles independientes y un saludo más corto',
      paragraphs: [
        'QUIC (RFC 9000, 2021) es un transporte que corre sobre UDP, el protocolo más simple de internet, y trae dentro la confiabilidad que antes daba TCP, pero por flujo: si se pierde un paquete de la foto, solo la foto espera; el menú sigue. HTTP/3 (RFC 9114, 2022) es HTTP montado sobre QUIC.',
        'QUIC además une el saludo de transporte y el de cifrado (TLS 1.3 va incluido y es obligatorio). Con TCP + TLS 1.3 necesitas 2 viajes de ida y vuelta (RTT) antes de enviar la primera petición: 1 para TCP y 1 para TLS. Con QUIC basta 1. Si el RTT es de 100 ms (ejemplo didáctico), pasas de ~200 ms a ~100 ms de espera.',
        'Si el usuario ya se conectó antes, QUIC permite enviar datos en el primer paquete, sin esperar ningún viaje: eso es 0-RTT. Es la vía más rápida para quien vuelve a la app, pero tiene letra chica.',
      ],
      why: '¿Por qué no arreglar TCP? Vive dentro del sistema operativo de miles de millones de equipos, y muchos aparatos intermedios de la red descartan lo que no reconocen, así que cualquier cambio tarda años en llegar. Google empezó QUIC en 2012 (diseño de Jim Roskind) sobre UDP, que esos aparatos ya dejaban pasar, y lo probó en Chrome y en sus servidores antes de llevarlo al IETF (Langley y otros, SIGCOMM 2017).',
      commonMistake: 'Aceptar cualquier petición en 0-RTT. Un atacante puede capturar esos primeros datos y reenviarlos (repetición). El RFC 9001 (2021) recuerda que desactivar 0-RTT es la defensa más efectiva; si lo usas, acepta por esa vía solo peticiones que puedan repetirse sin daño, como un GET, nunca un POST /pagos.',
      infoCard: {
        title: 'Viajes antes de la primera petición',
        rows: [
          { label: 'TCP + TLS 1.3', value: '2 RTT' },
          { label: 'QUIC (1.ª vez)', value: '1 RTT', highlight: 'good' },
          { label: 'QUIC 0-RTT (reconexión)', value: '0 RTT · riesgo de repetición', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Transporte', value: 'QUIC sobre UDP', tone: 'olive' },
        { label: 'Pérdida', value: 'Solo espera ese flujo', tone: 'blue' },
      ],
      changedNodeIds: ['server'],
      nodes: [
        { id: 'mobile', label: 'App móvil', sublabel: 'Cliente HTTP/3', kind: 'client', x: 150, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'server',
          label: 'Servidor HTTP/3',
          sublabel: 'QUIC · flujos aislados',
          kind: 'api',
          x: 580,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'HTTP/3',
          inspector: {
            role: 'Recupera cada flujo por separado: una pérdida no frena a los demás.',
            analogy: 'Cada auto con su propio carril: un auto detenido no frena a los otros.',
            samplePayload: 'Saludo QUIC + TLS 1.3 en 1 RTT',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'mobile', to: 'server', type: 'request', label: 'Saludo 1 RTT' },
        { id: 'e2', from: 'server', to: 'mobile', type: 'response', label: 'Sin freno global' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'h3-4',
      shortTitle: 'Migración y cifras',
      tag: 'TÉCNICA',
      title: 'Cambiar de Wi-Fi a 4G sin cortar, y lo que dicen las cifras',
      paragraphs: [
        'QUIC no identifica la conexión por IP y puerto, sino por un identificador de conexión que viaja en los paquetes. Si pasas de Wi-Fi a 4G, el servidor reconoce ese identificador aunque llegue desde otra IP, y la conexión sigue viva. Eso es la migración de conexión (RFC 9000, sección 9).',
        '¿Cuánto ayuda en la práctica? Cloudflare midió en 2024 el tiempo de conexión de sitios con y sin HTTP/3: la mediana bajó de 174 a 130 ms y el p95, de 695 a 579 ms. Acelera la conexión y la recuperación ante pérdidas; no acelera una consulta lenta a la base de datos.',
        'Adopción: según Cloudflare Radar (resumen 2025), el 21 % de las peticiones a su red usó HTTP/3, el 50 % HTTP/2 y el 29 % HTTP/1.x. W3Techs (diciembre de 2026) reporta HTTP/3 en el 41.3 % de los sitios web. Que un sitio lo soporte no significa que todo su tráfico viaje por él.',
      ],
      why: 'El dolor de cambiar de red es viejo: Apple activó Multipath TCP en iOS 7 (2013) para Siri, justamente para que una consulta de voz no se cortara al pasar del Wi-Fi a la red celular. Pero esa extensión de TCP exige soporte en el sistema operativo de ambos extremos y algunos aparatos intermedios la bloquean. QUIC resolvió lo mismo con un identificador que viaja en sus propios paquetes, sin depender de la IP.',
      whenNotToUse: 'Entre servicios de tu propio centro de datos, con una red estable y casi sin pérdidas, la ganancia de HTTP/3 es pequeña y gRPC sobre HTTP/2 sigue siendo lo normal. Además, algunas redes corporativas bloquean UDP: el navegador conecta primero por HTTP/2 y solo cambia a HTTP/3 si el servidor lo anuncia (cabecera Alt-Svc) y la red lo deja pasar. Ese plan B es obligatorio.',
      infoCard: {
        title: 'Cloudflare 2024 · tiempo de conexión',
        rows: [
          { label: 'Sin HTTP/3 (p50)', value: '174 ms' },
          { label: 'Con HTTP/3 (p50)', value: '130 ms', highlight: 'good' },
          { label: 'p95 (sin vs. con)', value: '695 vs. 579 ms', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'HTTP/3 en Cloudflare', value: '21 % de peticiones (2025)', tone: 'olive' },
        { label: 'Sitios con HTTP/3', value: '41.3 % (W3Techs, 2026)', tone: 'blue' },
      ],
      changedNodeIds: ['wifi', 'lte'],
      nodes: [
        { id: 'wifi', label: 'Móvil en Wi-Fi', sublabel: 'IP de la casa', kind: 'client', x: 130, y: 130, tone: 'amber', status: 'dimmed' },
        {
          id: 'lte',
          label: 'Móvil en 4G',
          sublabel: 'IP nueva',
          kind: 'client',
          x: 130,
          y: 320,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'El mismo teléfono después de salir de casa: cambió su IP, no su identificador de conexión.',
          },
        },
        {
          id: 'server',
          label: 'Servidor HTTP/3',
          sublabel: 'Reconoce el mismo ID',
          kind: 'api',
          x: 580,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'MISMA CONEXIÓN',
          inspector: {
            role: 'Asocia los paquetes por identificador de conexión, no por IP y puerto.',
            samplePayload: 'Connection ID: 8f3a…',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'wifi', to: 'server', type: 'request', label: 'Antes', dashed: true },
        { id: 'e2', from: 'lte', to: 'server', type: 'response', label: 'Sigue viva' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
    },
    {
      id: 'h3-5',
      shortTitle: 'CDN y Edge',
      tag: 'SOLUCIÓN',
      title: 'CDN y Edge: acercar la respuesta al usuario',
      paragraphs: [
        'Ningún protocolo vence a la física. La luz en la fibra óptica viaja a unos 200,000 km/s. De Lima a un centro de datos en Virginia (EE. UU.) hay unos 5,700 km en línea recta: ida y vuelta son 11,400 km, o sea, al menos ~57 ms de RTT antes de que el servidor haga nada. Las rutas reales son más largas, así que en la práctica es más.',
        'Una CDN (Content Delivery Network) es una red de servidores repartidos por muchas ciudades que guardan copias de tus archivos públicos: imágenes, CSS, JavaScript y video. El usuario de Lima los descarga desde un nodo cercano y tu servidor de origen solo trabaja la primera vez.',
        'Edge Computing va un paso más allá: ejecutar funciones pequeñas de TU código en esos mismos nodos del borde, cerca del usuario. Es como abrir una sucursal de barrio: lo que se resuelve ahí no viaja hasta la sede central.',
      ],
      why: 'La latencia mínima la pone la distancia: ni un servidor más potente ni un protocolo más nuevo bajan de lo que tarda la luz en ir y volver. La única forma de bajar ese piso es acortar el viaje, y eso es justo lo que hacen la CDN y el Edge.',
      hudPills: [
        { label: 'Mínimo físico Lima ↔ Virginia', value: '≈ 57 ms RTT', tone: 'amber' },
        { label: 'Con nodo local', value: 'Viaje corto', tone: 'olive' },
      ],
      changedNodeIds: ['cdn'],
      nodes: [
        { id: 'client', label: 'Usuario en Lima', sublabel: 'Pide logo + video', kind: 'client', x: 125, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'cdn',
          label: 'Nodo CDN Lima',
          sublabel: 'Copia local',
          kind: 'cdn',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'HIT LOCAL',
          inspector: {
            role: 'Sirve copias de archivos públicos desde la ciudad del usuario.',
            analogy: 'La tienda de barrio que ya tiene stock y no pide a la fábrica.',
            samplePayload: 'Cache-Control: public, max-age=31536000',
          },
        },
        { id: 'origin', label: 'Origen Virginia', sublabel: '≈ 5,700 km', kind: 'api', x: 645, y: 220, tone: 'blue', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'cdn', type: 'request', label: 'GET /logo.webp' },
        { id: 'e2', from: 'cdn', to: 'client', type: 'response', label: 'Copia cercana' },
        { id: 'e3', from: 'cdn', to: 'origin', type: 'event', label: 'Solo 1.ª vez', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'h3-6',
      shortTitle: 'Qué va en el borde',
      tag: 'CLAVE',
      title: 'Qué conviene ejecutar en el borde y qué no',
      paragraphs: [
        'Buenas tareas para el borde: servir respuestas públicas desde caché, redirigir (por idioma o desde una URL vieja), rechazar temprano peticiones sin credencial o con un token vencido y decidir a qué versión del sitio va cada usuario. Todas comparten algo: se resuelven con lo que ya está en el nodo, sin consultar una base de datos lejana.',
        'La trampa: una función en el borde que hace 3 consultas seguidas a una base de datos en Virginia. Haz la cuenta con un RTT de 120 ms (ejemplo didáctico): 15 ms hasta el borde + 3 × 120 ms = 375 ms. Si ese código corriera junto a la base de datos, pagarías un solo viaje largo (~120 ms) más 3 consultas locales de pocos milisegundos.',
        'Cloudflare documenta el mismo caso (usuario en Sídney, base de datos en Fráncfort): los viajes repetidos se suman, y por eso su plataforma permite ubicar la función cerca de la base de datos en vez de cerca del usuario (documentación de Placement, 2026).',
      ],
      why: 'Cuando Cloudflare y AWS empezaron a ofrecer, hacia 2017, la ejecución de código propio en sus nodos del borde, mover funciones allí se volvió fácil y pronto asomó la trampa de este paso: funciones cerca del usuario, pero lejos de sus datos. Cloudflare reconoció el problema en mayo de 2023 al lanzar Smart Placement, que mueve la función junto al servidor que más consulta cuando eso reduce el tiempo total de respuesta.',
      whenNotToUse: 'No lleves al borde la lógica que escribe varias veces en la base de datos o que necesita leer el dato más reciente: ahí el borde solo agrega viajes largos. Tampoco ganas mucho si tus usuarios y tu base de datos ya están en la misma región.',
      commonMistake: 'Medir solo el tramo usuario → borde (15 ms) y olvidar los viajes borde → base de datos. La latencia que siente el usuario es la suma de TODOS los viajes que ocurren uno detrás de otro.',
      callout: {
        kind: 'warning',
        title: 'Regla de cercanía de datos',
        text: 'El cómputo va donde están los datos que necesita. Si la respuesta depende de varias consultas a una base de datos central, el código vive junto a esa base de datos.',
      },
      hudPills: [
        { label: 'Ideal en el borde', value: 'Caché, redirecciones, filtros', tone: 'olive' },
        { label: 'Trampa', value: '3 viajes SQL = +360 ms', tone: 'coral' },
      ],
      changedNodeIds: ['edge', 'db'],
      nodes: [
        { id: 'client', label: 'Usuario Lima', sublabel: '15 ms al borde', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'edge',
          label: 'Función Edge',
          sublabel: 'Sucursal local',
          kind: 'cdn',
          x: 350,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Código propio que corre en el nodo del borde más cercano al usuario.',
            analogy: 'La sucursal de barrio: rápida para trámites simples, lenta si cada trámite exige llamar a la sede.',
          },
        },
        { id: 'db', label: 'BD central', sublabel: 'Virginia · 120 ms RTT', kind: 'db', x: 635, y: 220, tone: 'coral', status: 'hot', badge: 'RTT ALTO' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'edge', type: 'response', label: '15 ms local' },
        { id: 'e2', from: 'edge', to: 'db', type: 'error', label: '3 consultas = +360 ms', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 850, dwellMs: 360, burst: 'fail' },
      ],
    },
    {
      id: 'h3-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Cuándo usar cada protocolo y cada capa',
      paragraphs: [
        'Elige según el patrón real de tráfico, deja siempre un plan B y mide antes de asumir que algo es más rápido:',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Aquí termina el Nivel 1. Ya sabes cómo viaja una petición, cuánto tarda, cuánto tráfico esperar y cómo se hablan cliente y servidor: la app de comida funciona. En el Nivel 2 llega la pregunta siguiente: ¿qué pasa cuando miles de usuarios entran a la vez y un solo servidor ya no alcanza? Toca hacer crecer el sistema, y la historia sigue con una plataforma de cursos en línea.',
      },
      recapTable: {
        headers: ['Opción', 'Cuándo brilla', 'Límite real', 'Fuente'],
        rows: [
          ['HTTP/1.1', 'Clientes simples, herramientas y compatibilidad total', 'Una petición a la vez por conexión', 'RFC 9112 (2022)'],
          ['HTTP/2', 'Web y APIs con muchas peticiones; gRPC entre servicios', 'Un paquete perdido frena toda la conexión TCP', 'RFC 9113 (2022); RFC 9114, sección 1.1'],
          ['HTTP/3 (QUIC)', 'Móviles con pérdidas o que cambian de red', 'UDP bloqueado en algunas redes: mantener HTTP/2 de respaldo', 'RFC 9000 (2021); Cloudflare (2024)'],
          ['0-RTT', 'Reconexión inmediata de usuarios que vuelven', 'Puede repetirse: solo peticiones sin efectos', 'RFC 9001, sección 9.2 (2021)'],
          ['CDN', 'Archivos y respuestas públicas, iguales para todos', 'Hay que versionar o invalidar al cambiar el contenido', 'Física de la fibra (cálculo propio)'],
          ['Edge', 'Redirecciones, filtros rápidos, respuestas en caché', 'No arregla viajes repetidos a una base de datos lejana', 'Cloudflare, documentación de Placement (2026)'],
        ],
      },
      hudPills: [{ label: 'Criterio', value: 'Medir antes de asumir velocidad', tone: 'olive' }],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'HTTP/3 + respaldo HTTP/2', kind: 'client', x: 155, y: 220, tone: 'amber', status: 'normal' },
        { id: 'edge', label: 'CDN + Origen', sublabel: 'Datos cerca del cómputo', kind: 'cdn', x: 530, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [{ id: 'e1', from: 'client', to: 'edge', type: 'response', label: 'Red optimizada' }],
      sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
    },
  ],
  references: [
    { title: 'RFC 9114: HTTP/3', publisher: 'IETF (M. Bishop, ed.)', year: 2022, url: 'https://www.rfc-editor.org/rfc/rfc9114', confidence: 'alta', note: 'Head-of-line blocking de HTTP/2 sobre TCP y flujos independientes en QUIC.' },
    { title: 'RFC 9000: QUIC: A UDP-Based Multiplexed and Secure Transport', publisher: 'IETF', year: 2021, url: 'https://www.rfc-editor.org/rfc/rfc9000', confidence: 'alta', note: 'Saludo combinado de transporte y cifrado; migración de conexión.' },
    { title: 'RFC 9001: Using TLS to Secure QUIC', publisher: 'IETF', year: 2021, url: 'https://www.rfc-editor.org/rfc/rfc9001', confidence: 'alta', note: 'Riesgo de repetición con 0-RTT (sección 9.2).' },
    { title: 'Network performance update: Security Week 2024', publisher: 'Cloudflare (D. Tuber)', year: 2024, url: 'https://blog.cloudflare.com/network-performance-update-security-week-2024/', confidence: 'media', note: 'Tiempo de conexión p50 130 vs. 174 ms y p95 579 vs. 695 ms con y sin HTTP/3.' },
    { title: 'The 2025 Cloudflare Radar Year in Review', publisher: 'Cloudflare (D. Belson)', year: 2025, url: 'https://blog.cloudflare.com/radar-2025-year-in-review/', confidence: 'media', note: 'Peticiones en 2025: 50 % HTTP/2, 29 % HTTP/1.x y 21 % HTTP/3.' },
    { title: 'Usage statistics of HTTP/3 for websites', publisher: 'W3Techs', year: 2026, url: 'https://w3techs.com/technologies/details/ce-http3', confidence: 'media', note: '41.3 % de los sitios usa HTTP/3 (diciembre de 2026).' },
  ],
}

export default lesson
