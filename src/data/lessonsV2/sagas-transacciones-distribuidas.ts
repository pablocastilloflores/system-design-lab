import type { Lesson } from '../types'

/**
 * Módulo 07 · Arquitectura — lección NUEVA: Sagas y transacciones distribuidas.
 * Se ubica justo después de `outbox-cdc-idempotencia` (orden 15) y antes de la de RAG (orden 20).
 * Fuentes: ver `references` (visibles para el alumno).
 * DDIA 2.ª ed. se cita solo para 2PC (cap. 8) y CQRS (cap. 3): las Sagas no aparecen en su índice.
 */
const lesson: Lesson = {
  id: 'sagas-transacciones-distribuidas',
  moduleId: '06-arquitectura',
  levelId: 3,
  orderInModule: 17,
  template: 'v2',
  title: 'Sagas: transacciones que cruzan varios servicios',
  summary:
    'Un pedido toca Pagos, Inventario y Envíos, cada uno con su propia base de datos, y no existe un COMMIT global. Cómo una Saga logra «todo o nada» con transacciones locales y compensaciones, cuándo usar coreografía u orquestación, qué aislamiento pierdes y cuándo es mejor no usarla.',
  durationMin: 15,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['outbox-cdc-idempotencia'],
  introducesTerms: ['Saga', 'Transacción compensatoria', 'Coreografía', 'Orquestación', 'Lock semántico', 'CQRS'],
  relatedChallengeIds: ['reto-transactional-outbox', 'audit-dual-write'],
  youWillLearn: [
    'Por qué no existe un COMMIT que abarque las bases de datos de varios servicios',
    'Qué es una Saga (Garcia-Molina y Salem, 1987) y cómo se diseñan sus compensaciones en lenguaje de negocio',
    'Cuándo coordinar con coreografía (eventos) y cuándo con orquestación (un coordinador con estado)',
    'Qué aislamiento pierdes y cómo lo compensan los estados pendientes y los locks semánticos',
    'Para qué sirve CQRS en las lecturas y cuándo conviene NO usar una Saga',
  ],
  defaultSim: {
    scenarioKind: 'outbox',
    qps: 900,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: true,
    protocol: 'REST',
    outboxEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Ninguna Saga atascada a la mitad',
    goalText:
      'Pagos muere justo después de confirmar el cobro y antes de avisar al siguiente paso. Mantén la caída activa y logra 0% de eventos perdidos (Sagas atascadas) y 0% de errores.',
    hint: 'Cada paso de la Saga debe guardar su evento en la misma transacción local que su cambio. Y con un nodo caído, revisa si las réplicas que quedan aguantan la carga.',
    initialSim: {
      scenarioKind: 'outbox',
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      outboxEnabled: false,
    },
    levers: ['outboxEnabled'],
    solutionHintPatch: { outboxEnabled: true, replicas: 3 },
    evaluate: (p, res) => ({
      passed: p.nodeFailure && Boolean(p.outboxEnabled) && res.consistencyRiskPct === 0 && res.errorRatePct === 0,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Outbox: ${p.outboxEnabled ? 'ON' : 'OFF'} · Sagas atascadas: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · CPU API: ${res.apiCpuPct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'sga-1',
      shortTitle: 'Sin COMMIT global',
      tag: 'PROBLEMA',
      title: 'Un pedido, tres servicios y ningún COMMIT que los abarque',
      paragraphs: [
        'Ya sabes publicar un evento sin perderlo. Ahora el reto es mayor: tu tienda ya se dividió en servicios y cada uno tiene su propia base de datos: Pagos cobra la tarjeta, Inventario aparta las unidades y Envíos agenda la entrega. Confirmar un pedido exige que los tres digan que sí. En el monolito era un solo BEGIN … COMMIT; ahora son tres bases de datos distintas.',
        'Mira la secuencia: Pagos cobra 80 USD y confirma (COMMIT). Luego Inventario descubre que no queda stock y falla. Pagos ya confirmó su transacción y no hay un ROLLBACK que cruce la red: el cliente quedó cobrado por un producto que nunca recibirá.',
        'Ya viste por qué 2PC no es la salida: bloquea a los participantes mientras el coordinador decide, y muchos brokers y bases de datos no lo soportan. Necesitas otra forma de llegar a «todo o nada» sin un COMMIT global.',
      ],
      why: 'Pat Helland, veterano de los sistemas transaccionales, lo planteó en 2007 («Life beyond Distributed Transactions: an Apostate\'s Opinion», CIDR): las aplicaciones que deben crecer casi sin límite no pueden depender de transacciones que abarquen varias máquinas y tienen que coordinar sus partes con mensajes. Los microservicios, con una base de datos por servicio, chocaron con el mismo muro.',
      commonMistake:
        'Llamar a los tres servicios seguidos desde Pedidos dentro de un try/catch y «revertir a mano» en el catch. Si el proceso muere a mitad del camino, nadie recuerda qué pasos ya se hicieron ni cuáles hay que deshacer.',
      hudPills: [
        { label: 'Pago', value: 'Cobrado ✓', tone: 'olive' },
        { label: 'Stock', value: 'Agotado ✗', tone: 'coral' },
      ],
      diagramNote: 'Cada servicio confirma en su propia base de datos: el fallo de Inventario no deshace el cobro de Pagos',
      changedNodeIds: ['inv'],
      nodes: [
        {
          id: 'orders',
          label: 'API Pedidos',
          sublabel: 'Quiere «todo o nada»',
          kind: 'api',
          x: 130,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Necesita que Pagos, Inventario y Envíos confirmen, pero no controla sus bases de datos.',
            analogy: 'Organizar un viaje: pagaste el vuelo y luego el hotel no tiene cuartos. La aerolínea no se entera sola.',
          },
        },
        { id: 'pay', label: 'Pagos', sublabel: 'BD propia', kind: 'service', x: 420, y: 110, tone: 'olive', status: 'normal', badge: 'COMMIT ✓' },
        { id: 'inv', label: 'Inventario', sublabel: 'BD propia', kind: 'service', x: 420, y: 330, tone: 'coral', status: 'hot', badge: 'SIN STOCK' },
        { id: 'ship', label: 'Envíos', sublabel: 'Nunca se entera', kind: 'service', x: 680, y: 220, tone: 'neutral', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'orders', to: 'pay', type: 'request', label: 'Cobrar 80 USD' },
        { id: 'e2', from: 'orders', to: 'inv', type: 'error', label: 'Reservar → falla' },
        { id: 'e3', from: 'inv', to: 'ship', type: 'event', label: 'No llega', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 200 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-2',
      shortTitle: 'Saga y compensación',
      tag: 'SOLUCIÓN',
      title: 'La Saga: una cadena de transacciones locales, cada una con su «deshacer» de negocio',
      paragraphs: [
        'La regla de una Saga: cada paso T1, T2… Tn es una transacción local en UN servicio, y cada uno tiene una transacción compensatoria C1, C2… que deshace su efecto. La Saga termina de una de dos formas: se completan todos los pasos, o se completan T1…Tj y luego se ejecutan Cj…C1 en orden inverso.',
        'Compensar no es un ROLLBACK. T1 ya se confirmó y otros pudieron verlo: el cliente recibió la notificación del cobro. Por eso la compensación se expresa en lenguaje de negocio: el cobro no se borra, se emite un reembolso; la reserva de stock se libera; un correo enviado no se «desenvía», se manda otro que dice «tu pedido se canceló».',
        'Ordena los pasos con intención: primero los que más probablemente fallen y son fáciles de deshacer (apartar stock), y al final los que no tienen vuelta atrás (despachar el camión). Microsoft llama pivote al punto de no retorno: a partir de ese paso la Saga ya no compensa, solo reintenta hasta terminar.',
      ],
      why: 'En 1987, Hector Garcia-Molina y Kenneth Salem (Princeton) estudiaban transacciones de larga duración que mantenían bloqueados recursos de la base de datos y frenaban a todas las demás. Propusieron partirlas en una secuencia de transacciones cortas con compensaciones y las llamaron Sagas. Hoy el dolor es otro (cada servicio tiene su base de datos), pero la solución es la misma; Chris Richardson (microservices.io) la popularizó para microservicios.',
      commonMistake:
        'Diseñar la compensación como un DELETE de la fila original. Otros servicios, los informes y el propio cliente ya vieron el cobro: borrarlo deja huecos en la contabilidad. Registra un hecho nuevo (el reembolso) y haz la compensación idempotente, porque también puede reintentarse.',
      whatChanged: [
        { type: '+', text: 'Cada paso confirma en su propia BD (transacción local)' },
        { type: '+', text: 'Cada paso tiene una compensación de negocio definida' },
        { type: '-', text: 'Esperar un ROLLBACK que cruce varios servicios' },
      ],
      hudPills: [
        { label: 'Éxito', value: 'T1 → T2 → … → Tn', tone: 'olive' },
        { label: 'Fallo en T2', value: 'C1 (reembolso)', tone: 'amber' },
      ],
      diagramNote: 'Inventario falla en T2: la Saga ejecuta C1 y Pagos emite un reembolso, no borra el cobro',
      changedNodeIds: ['refund'],
      nodes: [
        { id: 'pay', label: 'Pagos · T1', sublabel: 'Cobra y confirma', kind: 'service', x: 115, y: 220, tone: 'olive', status: 'normal', badge: 'COMMIT ✓' },
        { id: 'inv', label: 'Inventario · T2', sublabel: 'Sin stock', kind: 'service', x: 390, y: 220, tone: 'coral', status: 'hot' },
        {
          id: 'refund',
          label: 'Pagos · C1',
          sublabel: 'Emite reembolso',
          kind: 'service',
          x: 655,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Compensa T1 con un hecho de negocio nuevo: un reembolso, no un borrado.',
            analogy: 'Si el hotel no tiene cuartos, la aerolínea no «borra» tu vuelo: te devuelve el dinero y queda registrado.',
            samplePayload: "INSERT INTO reembolsos (pago_id, motivo) VALUES (881, 'saga_cancelada')",
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'pay', to: 'inv', type: 'event', label: 'T1 ✓ → T2' },
        { id: 'e2', from: 'inv', to: 'refund', type: 'error', label: 'T2 falla → C1' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-3',
      shortTitle: 'Coreografía',
      tag: 'TÉCNICA',
      title: 'Coreografía: cada servicio reacciona a eventos, sin un director',
      paragraphs: [
        'En la coreografía no hay un jefe. Pedidos guarda el pedido como PENDIENTE y publica «pedido_creado». Pagos lo escucha, cobra y publica «pago_aprobado». Inventario lo escucha, aparta las unidades y publica «stock_reservado». Pedidos escucha ese último evento y marca el pedido como CONFIRMADO.',
        'Los fallos también viajan como eventos: Inventario publica «stock_agotado», Pagos lo escucha y emite el reembolso, y Pedidos marca el pedido como CANCELADO. Cada servicio solo conoce los eventos que le importan.',
        'Lo que ya sabes encaja aquí: cada paso guarda su cambio y su evento con Outbox, porque si el proceso muere tras el COMMIT, la Saga se queda atascada a la mitad. Y cada consumidor es idempotente, porque los eventos llegan al-menos-una-vez.',
        'Su debilidad aparece al crecer: el flujo no está escrito en ningún lugar, sino repartido entre suscripciones. Responder «¿en qué paso va el pedido 42?» exige juntar logs de varios servicios, y es fácil crear ciclos de eventos entre servicios. Las pruebas de integración también se complican.',
      ],
      why: 'Antes de los microservicios, muchas empresas concentraban la integración en un bus central (ESB) que enrutaba, transformaba mensajes y aplicaba reglas de negocio. James Lewis y Martin Fowler (2014) resumieron la reacción con la frase «smart endpoints and dumb pipes»: la inteligencia vive en los servicios, que reaccionan a mensajes, y el transporte solo los lleva.',
      hudPills: [
        { label: 'Coordinación', value: 'Eventos, sin jefe', tone: 'blue' },
        { label: 'Visibilidad', value: 'Repartida', tone: 'amber' },
      ],
      diagramNote: 'Abre el Simulador What-If: sin Outbox, una caída tras el COMMIT pierde el evento y la Saga queda a medias',
      changedNodeIds: ['queue'],
      simPreset: { scenarioKind: 'outbox', nodeFailure: true, outboxEnabled: false },
      nodes: [
        { id: 'orders', label: 'Pedidos', sublabel: 'PENDIENTE', kind: 'service', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'queue',
          label: 'Bus de eventos',
          sublabel: 'Kafka / cola',
          kind: 'queue',
          x: 390,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Transporta los eventos de dominio; cada servicio se suscribe a los que le interesan.',
            analogy: 'Una pista de baile sin director: cada bailarín reacciona al paso del otro.',
            samplePayload: '{ "tipo": "pago_aprobado", "pedido_id": 42 }',
          },
        },
        { id: 'pay', label: 'Pagos', sublabel: 'Cobra', kind: 'service', x: 650, y: 110, tone: 'olive', status: 'normal' },
        { id: 'inv', label: 'Inventario', sublabel: 'Aparta stock', kind: 'service', x: 650, y: 330, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'orders', to: 'queue', type: 'event', label: 'pedido_creado' },
        { id: 'e2', from: 'queue', to: 'pay', type: 'event', label: 'Lo escucha' },
        { id: 'e3', from: 'pay', to: 'queue', type: 'event', label: 'pago_aprobado' },
        { id: 'e4', from: 'queue', to: 'inv', type: 'event', label: 'Reserva' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-4',
      shortTitle: 'Orquestación',
      tag: 'TÉCNICA',
      title: 'Orquestación: un coordinador que conoce el guion completo',
      paragraphs: [
        'En la orquestación, un componente, el orquestador de la Saga, conoce el guion completo. Envía comandos («cobra 80 USD», «reserva 2 unidades»), espera cada respuesta y decide el siguiente paso. Si Inventario responde «sin stock», es el orquestador quien ordena a Pagos «reembolsa».',
        'El orquestador guarda en su propia base de datos en qué estado va cada pedido: PAGO_PENDIENTE, STOCK_PENDIENTE, COMPENSANDO, CONFIRMADO. Si se reinicia, lee ese estado y continúa. Sus comandos también salen con Outbox, y los participantes los procesan de forma idempotente.',
        'Ganas visibilidad: el flujo está en un solo lugar, es fácil de probar y de consultar, y no hay ciclos entre servicios. Pagas con una pieza más que debe ser redundante, porque si cae se detienen las Sagas en curso. Existen motores de flujos de trabajo durables, como Temporal o AWS Step Functions, que guardan ese estado por ti.',
        '¿Cuál elegir? La guía de Microsoft (Azure Architecture Center) recomienda la coreografía para flujos simples con pocos servicios, y la orquestación para flujos complejos, con ramas, o que van a sumar servicios. Una buena señal: si negocio pregunta seguido «¿dónde se atoró este pedido?», necesitas un orquestador.',
      ],
      why: 'Netflix lo explicó al presentar Conductor, su orquestador, en diciembre de 2016: en sus pruebas la coreografía no escalaba bien, porque los flujos quedaban incrustados en el código de varias aplicaciones y no había una forma sistemática de responder «¿cuánto le falta al proceso X?». Un orquestador pone el flujo y su estado en un solo lugar que se puede consultar.',
      infoCard: {
        title: 'Coreografía vs. orquestación',
        rows: [
          { label: 'Flujo', value: 'Coreo: repartido · Orq: en un lugar', highlight: 'warn' },
          { label: 'Piezas extra', value: 'Coreo: ninguna · Orq: orquestador', highlight: 'good' },
          { label: 'Mejor para', value: 'Coreo: 2–3 pasos · Orq: flujos largos', highlight: 'good' },
        ],
      },
      whenNotToUse:
        'Si tu flujo tiene dos pasos y casi no cambia, un orquestador (con su base de datos, su despliegue y sus réplicas) es más infraestructura que problema: la coreografía basta.',
      commonMistake:
        'Meter reglas de negocio de Pagos o de Inventario dentro del orquestador. Solo debe decidir el orden y las compensaciones; si termina calculando impuestos y validando tarjetas, recreaste un monolito, ahora distribuido.',
      hudPills: [
        { label: 'Coordinación', value: 'Comandos + respuestas', tone: 'blue' },
        { label: 'Estado', value: 'Persistido en el orquestador', tone: 'olive' },
      ],
      diagramNote: 'El orquestador envía comandos, recibe respuestas y decide cuándo compensar',
      changedNodeIds: ['orch'],
      nodes: [
        {
          id: 'orch',
          label: 'Orquestador',
          sublabel: 'Guarda el estado',
          kind: 'service',
          x: 160,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'STOCK_PENDIENTE',
          inspector: {
            role: 'Guarda en qué paso va cada Saga y ordena el siguiente paso o la compensación.',
            analogy: 'El director de orquesta: los músicos tocan bien su parte, pero él decide cuándo entra cada uno.',
            samplePayload: "UPDATE sagas SET estado = 'COMPENSANDO' WHERE pedido_id = 42",
          },
        },
        { id: 'pay', label: 'Pagos', sublabel: 'Cobra / reembolsa', kind: 'service', x: 560, y: 110, tone: 'olive', status: 'normal' },
        { id: 'inv', label: 'Inventario', sublabel: 'Responde «sin stock»', kind: 'service', x: 560, y: 330, tone: 'coral', status: 'hot' },
      ],
      edges: [
        { id: 'e1', from: 'orch', to: 'pay', type: 'request', label: 'Cobra' },
        { id: 'e2', from: 'orch', to: 'inv', type: 'request', label: 'Reserva' },
        { id: 'e3', from: 'inv', to: 'orch', type: 'error', label: 'Sin stock' },
        { id: 'e4', from: 'pay', to: 'orch', type: 'response', label: 'Reembolsado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 260, burst: 'fail' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-5',
      shortTitle: 'Aislamiento perdido',
      tag: 'CLAVE',
      title: 'Lo que pierdes: la «I» de ACID, y cómo defenderte',
      paragraphs: [
        'Una transacción ACID aísla: nadie ve sus cambios a medias. Una Saga no: cada paso confirma de inmediato y queda visible para todos antes de que la Saga termine. Richardson lo resume así: a las Sagas les falta la «I» de ACID, el aislamiento.',
        'Dos anomalías típicas (Azure Architecture Center): lecturas sucias, cuando alguien lee datos que la Saga luego compensa (el reporte de ventas cuenta un pedido que terminó cancelado); y actualizaciones perdidas, cuando dos Sagas modifican el mismo dato y una pisa el cambio de la otra.',
        'Contramedida 1, estados pendientes y lock semántico: el pedido no nace CONFIRMADO sino PENDIENTE. Esa marca avisa a la interfaz y a otras Sagas que hay una operación en curso: la app muestra «procesando», y otra Saga que intente cancelar ese pedido espera o se rechaza. Es un candado de negocio, no un bloqueo de la base de datos.',
        'Contramedida 2, actualizaciones conmutativas: diseña los cambios para que el orden no importe (sumar o restar a un saldo en lugar de sobrescribirlo). Contramedida 3, releer el valor: antes de actualizar, comprueba que el dato no cambió desde que la Saga lo leyó; si cambió, detén el paso y compensa.',
      ],
      why: 'Garcia-Molina y Salem lo aceptaron a propósito en 1987: para no retener recursos, cada transacción de la Saga confirma y libera sus datos, y otras transacciones pueden ver esos resultados parciales antes de que la Saga termine. Richardson dedica a esta falta de aislamiento una sección de contramedidas en «Microservices Patterns» (2018), de donde salen las de este paso.',
      commonMistake:
        'Mostrar «¡Pedido confirmado!» en cuanto Pedidos guarda la fila. El cliente lo da por hecho y, si después falta stock, recibe una cancelación que parece un error del sistema. Muestra el estado pendiente hasta que la Saga termine.',
      hudPills: [
        { label: 'Aislamiento', value: 'No existe entre pasos', tone: 'coral' },
        { label: 'Defensa', value: 'Estado PENDIENTE', tone: 'olive' },
      ],
      diagramNote: 'El pedido en PENDIENTE funciona como candado de negocio: la app lo muestra y otra Saga no lo toca',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'app', label: 'App cliente', sublabel: 'Muestra «procesando»', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'db',
          label: 'BD Pedidos',
          sublabel: 'estado = PENDIENTE',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'LOCK SEMÁNTICO',
          inspector: {
            role: 'Marca el pedido como «en curso» para que nadie actúe sobre un resultado a medias.',
            analogy: 'El letrero «apartado» en un mueble de la tienda: no está vendido, pero nadie más puede llevárselo.',
            samplePayload: "UPDATE pedidos SET estado = 'CANCELADO' WHERE id = 42 AND estado <> 'PENDIENTE'",
          },
        },
        { id: 'other', label: 'Otra Saga', sublabel: 'Quiere cancelar', kind: 'service', x: 650, y: 220, tone: 'coral', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'db', to: 'app', type: 'response', label: 'Estado: PENDIENTE' },
        { id: 'e2', from: 'other', to: 'db', type: 'error', label: 'Espera o se rechaza' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-6',
      shortTitle: 'CQRS y cuándo no',
      tag: 'CLAVE',
      title: 'Leer entre servicios con CQRS, y cuándo NO usar una Saga',
      paragraphs: [
        'Otro dolor: la pantalla «Mis pedidos» quiere el pedido, el estado del pago y el número de guía del envío. Con una base de datos por servicio no hay un JOIN entre ellas, y llamar a tres servicios por cada vista es lento y frágil.',
        'CQRS (Command Query Responsibility Segregation, separar comandos de consultas) propone dos modelos: el de escritura, donde viven las Sagas y las reglas, y uno de lectura, una tabla desnormalizada que se alimenta de los eventos que ya publican los servicios. La pantalla lee solo de ahí. El costo: esa vista se actualiza con cierto retraso.',
        'Martin Fowler (2011) advierte que, para la mayoría de los sistemas, CQRS agrega una complejidad riesgosa y que conviene usarlo solo en partes concretas. Úsalo cuando las lecturas combinan datos de varios servicios o tienen una forma y una escala muy distintas de las escrituras.',
        'La mejor Saga es la que no necesitas. Si una regla como «nunca vender más unidades de las que hay» debe cumplirse siempre y al instante, intenta que los datos que la protegen vivan en UNA base de datos y usa una transacción local. Si dos servicios necesitan la misma transacción en cada operación, quizá la frontera entre ellos está mal trazada.',
      ],
      why: 'Fowler cuenta que oyó la idea por primera vez de Greg Young: un mismo modelo que sirve para escribir con reglas estrictas y para leer pantallas muy variadas termina siendo malo en ambas cosas. Separarlos permite optimizar cada uno, a cambio de mantener dos.',
      whenNotToUse:
        'No uses una Saga si los pasos caben en la misma base de datos: una transacción ACID local te da atomicidad y aislamiento gratis. Microsoft tampoco la recomienda cuando los pasos están muy acoplados entre sí o hay dependencias cíclicas entre servicios: ahí conviene replantear las fronteras.',
      hudPills: [
        { label: 'Escrituras', value: 'Sagas + reglas', tone: 'blue' },
        { label: 'Lecturas', value: 'Vista desnormalizada', tone: 'olive' },
      ],
      diagramNote: 'Los eventos de varios servicios alimentan una vista de solo lectura; la pantalla la consulta sin llamar a tres servicios',
      changedNodeIds: ['view'],
      nodes: [
        { id: 'bus', label: 'Eventos', sublabel: 'Pedidos · Pagos · Envíos', kind: 'queue', x: 115, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'view',
          label: 'Vista «Mis pedidos»',
          sublabel: 'Modelo de lectura',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Tabla desnormalizada que se actualiza con los eventos y solo se usa para leer.',
            analogy: 'El tablero de llegadas del aeropuerto: no decide nada, solo muestra lo que informan las aerolíneas.',
            samplePayload: "SELECT * FROM vista_mis_pedidos WHERE cliente_id = 7",
          },
        },
        { id: 'app', label: 'App cliente', sublabel: 'Pantalla de pedidos', kind: 'client', x: 650, y: 220, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'bus', to: 'view', type: 'event', label: 'Actualiza' },
        { id: 'e2', from: 'app', to: 'view', type: 'request', label: 'GET /mis-pedidos' },
        { id: 'e3', from: 'view', to: 'app', type: 'response', label: '1 consulta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sga-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: transacciones locales, compensaciones y estados pendientes',
      paragraphs: [
        'Sin COMMIT global, una Saga encadena transacciones locales y define cómo deshacer cada una en lenguaje de negocio. Elige coreografía para flujos cortos y orquestación para flujos largos, publica cada paso con Outbox, haz idempotentes a los participantes y protege lo que el aislamiento ya no cubre con estados pendientes.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes coordinar un pedido que cruza pagos, inventario y envíos sin un COMMIT global. Lo que falta: esos servicios producen un río de eventos que varios equipos quieren usar a la vez (detectar fraude en segundos, ver las ventas minuto a minuto, recalcular el último mes), y una cola que borra cada mensaje al leerlo no alcanza.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Qué cuesta o no garantiza', 'Fuente'],
        rows: [
          ['Saga', '«Todo o nada» sin COMMIT global', 'Aislamiento: los pasos se ven a medias', 'Garcia-Molina y Salem, SIGMOD (1987)'],
          ['Transacción compensatoria', 'Deshace un paso en lenguaje de negocio (reembolso)', 'Debe ser idempotente y no puede borrar la historia', 'Richardson, microservices.io «Saga»'],
          ['Coreografía', 'Flujos cortos sin piezas extra', 'Flujo repartido, difícil de seguir y probar', 'Microsoft, Azure Architecture Center «Saga»'],
          ['Orquestación', 'Flujo visible en un lugar, sin ciclos', 'Otra pieza que debe ser redundante', 'Microsoft, Azure Architecture Center «Saga»'],
          ['Lock semántico (estado PENDIENTE)', 'Evita actuar sobre resultados a medias', 'Más estados que la interfaz debe mostrar', 'Microsoft, Azure Architecture Center «Saga»'],
          ['CQRS', 'Lecturas que combinan varios servicios', 'Complejidad y vistas con retraso', 'Fowler, «CQRS» (2011); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 3'],
          ['Transacción local', 'Atomicidad y aislamiento completos', 'Solo dentro de UNA base de datos', 'Si cabe ahí, no necesitas una Saga'],
        ],
      },
      hudPills: [{ label: 'Fórmula', value: 'Saga + Outbox + idempotencia', tone: 'olive' }],
      nodes: [
        { id: 'orch', label: 'Saga', sublabel: 'Coreo u orquestación', kind: 'service', x: 115, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'pay', label: 'Pagos', sublabel: 'T1 / C1', kind: 'service', x: 390, y: 110, tone: 'olive', status: 'normal' },
        { id: 'inv', label: 'Inventario', sublabel: 'T2 / C2', kind: 'service', x: 390, y: 330, tone: 'olive', status: 'normal' },
        { id: 'ship', label: 'Envíos', sublabel: 'T3 (pivote)', kind: 'service', x: 660, y: 220, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'orch', to: 'pay', type: 'request', label: 'T1' },
        { id: 'e2', from: 'orch', to: 'inv', type: 'request', label: 'T2' },
        { id: 'e3', from: 'inv', to: 'ship', type: 'event', label: 'T3' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Sagas',
      publisher: 'H. Garcia-Molina y K. Salem, ACM SIGMOD',
      year: 1987,
      url: 'https://doi.org/10.1145/38713.38742',
      confidence: 'alta',
      note: 'Artículo original: pasos T1..Tn con compensaciones.',
    },
    {
      title: 'Pattern: Saga',
      publisher: 'Chris Richardson, microservices.io',
      year: 2026,
      url: 'https://microservices.io/patterns/data/saga.html',
      confidence: 'media',
      note: 'Coreografía vs. orquestación y falta de aislamiento.',
    },
    {
      title: 'Saga design pattern',
      publisher: 'Microsoft, Azure Architecture Center',
      year: 2026,
      url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/saga',
      confidence: 'alta',
      note: 'Pivote, anomalías y contramedidas.',
    },
    {
      title: 'CQRS',
      publisher: 'Martin Fowler',
      year: 2011,
      url: 'https://martinfowler.com/bliki/CQRS.html',
      confidence: 'media',
      note: 'CQRS solo en partes concretas.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: "O'Reilly Media",
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: '2PC (cap. 8) y CQRS (cap. 3).',
    },
  ],
}

export default lesson
