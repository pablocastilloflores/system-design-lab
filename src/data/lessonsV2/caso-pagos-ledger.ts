import type { Lesson } from '../types'

/**
 * Módulo 09 · Caso completo HLD/LLD — Pagos y ledger de partida doble. Lección NUEVA (orderInModule 70,
 * después de caso-notificaciones). Construye sobre caso-reservas-asiento (máquina de estados, conciliación, hold),
 * outbox-cdc-idempotencia y sagas-transacciones-distribuidas sin repetirlos.
 * Siete pasos de documento de diseño: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y 10×.
 * Fuentes: ver `references` (visibles para el alumno).
 * Comprobado en Node.js 22 (IEEE 754): 0.1 + 0.2 = 0.30000000000000004 en JavaScript.
 * Las cifras de carga del caso (2 millones de pagos/día, pico 3×, evento 10×, ~4 entradas por pago, ~200 bytes
 * por entrada, 10% de comisión) son SUPUESTOS didácticos.
 */
const lesson: Lesson = {
  id: 'caso-pagos-ledger',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 70,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Pagos y ledger de doble entrada',
  summary:
    'Un documento de diseño para cobrar sin cobrar dos veces y sin perder un centavo: requisitos e invariante de partida doble, estimación, API con Idempotency-Key, entradas inmutables en enteros, HLD con el ledger como fuente de verdad, la máquina de estados del pago a fondo y qué hacer ante timeouts ambiguos, webhooks desordenados y cuentas calientes.',
  durationMin: 20,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'outbox-cdc-idempotencia',
    'sagas-transacciones-distribuidas',
    'caso-reservas-asiento',
  ],
  introducesTerms: ['Ledger', 'Partida doble', 'Autorización y captura', 'Asiento de reverso'],
  relatedChallengeIds: ['audit-dual-write', 'reto-transactional-outbox', 'audit-retry-400', 'audit-asiento-carrera'],
  youWillLearn: [
    'Cómo expresar la invariante de un sistema de pagos: cada transacción suma cero y nunca se cobra dos veces',
    'Por qué el dinero se guarda en enteros de la unidad menor con su moneda, y nunca en float',
    'Cómo modelar un ledger de partida doble con entradas inmutables y saldos derivados o materializados',
    'La máquina de estados del pago (creado → autorizado → capturado → liquidado / reembolsado) y la diferencia entre autorizar y capturar',
    'Qué hacer ante un timeout ambiguo con la pasarela, webhooks duplicados o desordenados, una cuenta caliente y transacciones entre shards',
  ],
  defaultSim: {
    scenarioKind: 'outbox',
    qps: 600,
    replicas: 3,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    outboxEnabled: true,
  },
  mission: {
    title: 'Mini-misión: Capturas confirmadas que nadie se entera de que ocurrieron',
    goalText:
      'El servicio de Ledger procesa 600 capturas por segundo y un servidor muere justo después del COMMIT. Mantén la caída activa y logra 0% de eventos «pago_capturado» perdidos, 0% de errores y p95 < 150 ms.',
    hint: 'Apagar la caída no vale: los procesos mueren. El evento debe guardarse en la MISMA transacción que escribe las entradas del ledger (Transactional Outbox). Y con un servidor menos, necesitas margen de réplicas.',
    initialSim: {
      scenarioKind: 'outbox',
      qps: 600,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      outboxEnabled: false,
    },
    levers: ['outboxEnabled'],
    solutionHintPatch: { outboxEnabled: true, replicas: 3 },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        p.qps >= 600 &&
        Boolean(p.outboxEnabled) &&
        res.consistencyRiskPct === 0 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 150,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Outbox: ${p.outboxEnabled ? 'ON' : 'OFF'} · Réplicas: ${p.replicas} · Eventos perdidos: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'pay-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos e invariante: el dinero no se crea ni se destruye',
      paragraphs: [
        'Las reservas cuidaban un asiento y las notificaciones, un aviso. Aquí cuidas dinero. La situación clásica: llamas a la pasarela para cobrar, la red se corta y no sabes si cobró. Stripe lo dice explícito: tras un error de red, reintenta con la misma clave y, si el resultado sigue sin conocerse, consulta y concilia en vez de cobrar otra vez (Stripe, «Advanced error handling», 2026).',
        'Diseñamos los pagos de un marketplace: el comprador paga con tarjeta, la plataforma se queda una comisión y el resto se le debe al vendedor. Requisitos funcionales: (1) cobrar un pedido; (2) consultar el estado de un pago; (3) reembolsar total o parcialmente; (4) saber en todo momento cuánto se le debe a cada vendedor y cuánto ganó la plataforma.',
        'El registro que responde la pregunta (4) es el ledger (libro mayor): la lista de todos los movimientos de dinero entre cuentas, que nunca se edita y solo crece. No es la tabla de pagos: el pago cuenta qué pidió el cliente; el ledger cuenta dónde está cada centavo y por qué llegó ahí.',
        'Tres invariantes de negocio. (a) Partida doble: cada transacción mueve dinero de al menos una cuenta a al menos otra, y la suma de todas sus entradas, contando débitos con signo + y créditos con signo −, es exactamente cero. Así el dinero no se crea ni se destruye. (b) Nunca cobrar dos veces el mismo pedido. (c) Ninguna cuenta de vendedor queda en negativo.',
        'No funcionales: corrección por encima de todo (preferimos un 503 a un cobro doble), trazabilidad completa (cada centavo con su motivo, auditable años después), poca latencia propia sobre la de la pasarela y Multi-AZ. Fuera de alcance: antifraude, impuestos, cambio de moneda, suscripciones y procesar la tarjeta: eso lo hace un proveedor externo de pagos (PSP, la pasarela).',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: transacciones que se aplican completas o no se aplican (SQL vs. NoSQL, índices y transacciones), claves de idempotencia y Outbox (Outbox, CDC e Idempotencia), compensar en vez de deshacer (Sagas), y la máquina de estados con vencimiento y la conciliación (Reservas). Nuevo aquí: la partida doble (cada movimiento sale de una cuenta y entra en otra, y todo suma cero), autorizar y capturar en dos pasos, el asiento de reverso (corregir con una entrada nueva, nunca borrando) y la cuenta caliente (la que todos los pagos tocan a la vez).',
      },
      why: 'Un sistema que solo guarda «saldo = 120» no puede responder «¿por qué 120?». Cuando un vendedor reclama, auditoría pregunta o un bug duplica un abono, necesitas la historia completa. La contabilidad resolvió esto hace siglos con la doble entrada: cada movimiento dice de dónde viene el dinero y a dónde va (Modern Treasury, «Accounting for Developers», act. 2025).',
      infoCard: {
        title: 'Documento de diseño · Sección 1',
        rows: [
          { label: 'Funcional', value: 'Cobrar · Consultar · Reembolsar · Saldos' },
          { label: 'Invariante (a)', value: 'Σ entradas de cada transacción = 0', highlight: 'good' },
          { label: 'Invariante (b)', value: 'Nunca cobrar dos veces', highlight: 'good' },
          { label: 'Fuera de alcance', value: 'Antifraude · Impuestos · Cambio', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Invariante', value: 'Σ = 0 por transacción', tone: 'olive' },
        { label: 'Prioridad', value: 'Corrección > Disponibilidad', tone: 'coral' },
      ],
      diagramNote: 'El comprador paga una vez; la pasarela cobra una vez; el ledger anota de dónde sale y a dónde va cada centavo',
      changedNodeIds: ['ledger'],
      nodes: [
        {
          id: 'client',
          label: 'Comprador',
          sublabel: 'Paga 20.00 USD',
          kind: 'client',
          x: 115,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Inicia el pago y puede reintentarlo si su red falla: el sistema no debe cobrarle dos veces.',
            analogy: 'Quien pulsa «Pagar» dos veces porque la pantalla se quedó pensando.',
            samplePayload: 'POST /payments {"order_id":"o-77","amount_minor":2000,"currency":"USD"}',
          },
        },
        { id: 'api', label: 'API Pagos', sublabel: 'Orquesta el cobro', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'psp', label: 'PSP (pasarela)', sublabel: 'Habla con la tarjeta', kind: 'service', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        {
          id: 'ledger',
          label: 'Ledger',
          sublabel: 'Fuente de verdad',
          kind: 'db',
          x: 645,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          badge: 'Σ = 0',
          inspector: {
            role: 'Anota cada movimiento como débitos y créditos que suman cero; nunca edita lo anotado.',
            analogy: 'El cuaderno de caja de una tienda escrito con tinta: si te equivocas, no borras; anotas la corrección debajo.',
            samplePayload: "tx-501: +2000 psp_por_cobrar · −1800 vendedor_42 · −200 comisiones",
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /payments' },
        { id: 'e2', from: 'api', to: 'psp', type: 'request', label: 'Cobrar 1 vez' },
        { id: 'e3', from: 'api', to: 'ledger', type: 'response', label: 'Σ entradas = 0' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: poco volumen, mucha responsabilidad por fila',
      paragraphs: [
        'Mismo método de la lección de estimación rápida: supuestos explícitos, 1 día ≈ 100,000 s y pico ≈ 3× el promedio. Todos los números de este paso son supuestos didácticos, no mediciones de una empresa real.',
        'Supuestos: 2 millones de pagos al día → ~20 pagos/s de promedio y ~60/s en el pico diario; un evento especial (una gran oferta) multiplica ese pico por 10 → ~600 pagos/s. Cada pago produce unas 4 entradas en el ledger durante su vida (captura, comisión, liquidación y, a veces, reembolso) → ~8 millones de entradas al día.',
        'Disco: 8 millones × ~200 bytes ≈ 1.6 GB al día ≈ 0.6 TB al año, más índices. Y no se borra: los registros contables se conservan años por exigencias legales y de auditoría (el plazo depende del país). Un PostgreSQL bien dimensionado lo aguanta bastante tiempo: el volumen no es el reto.',
        'El reto está en otro lado: (1) la red con el PSP falla de formas ambiguas; (2) los webhooks llegan duplicados y desordenados; (3) todas las comisiones caen en UNA cuenta de la plataforma, así que 600 escrituras por segundo pelean por la misma fila de saldo. Es contención, como el asiento 14 del caso de reservas.',
      ],
      why: 'Modern Treasury llama cuenta caliente (hot account) a la que recibe un gran volumen de entradas, como la de comisiones de una plataforma, y su guía «Design a Ledger for Concurrency» (2026) recomienda no ponerle condiciones de saldo: bloquear solo las cuentas de usuario y dejar que las entradas de la cuenta caliente se apliquen de forma asíncrona. Por eso esta estimación busca contención, no solo volumen.',
      commonMistake:
        'Estimar solo QPS y concluir «es poco tráfico, cualquier cosa sirve». En pagos, 20 escrituras por segundo con un error de redondeo o un cobro duplicado cuestan más que 20,000 lecturas lentas. La estimación te dice cuántas máquinas; la invariante te dice cómo escribir cada fila.',
      infoCard: {
        title: 'Supuestos → consecuencias',
        rows: [
          { label: 'Pagos', value: '~20/s prom. · ~60/s pico · ~600/s evento' },
          { label: 'Entradas', value: '~8 M/día → ~0.6 TB/año', highlight: 'good' },
          { label: 'Retención', value: 'Años (según país)', highlight: 'warn' },
          { label: 'Cuello real', value: 'Fila de saldo de comisiones', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Pico', value: '~60 pagos/s (supuesto)', tone: 'blue' },
        { label: 'Evento 10×', value: '~600 pagos/s', tone: 'amber' },
        { label: 'Datos', value: '~0.6 TB/año', tone: 'olive' },
      ],
      diagramNote: 'Pocas escrituras por segundo, pero todas terminan tocando la misma cuenta de comisiones',
      changedNodeIds: ['fees'],
      simPreset: { scenarioKind: 'outbox', qps: 600, replicas: 3, cacheEnabled: false, outboxEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'client', label: '2 M pagos/día', sublabel: 'Supuesto didáctico', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: '~60/s en pico', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'ledger', label: 'Ledger', sublabel: '~0.6 TB/año', kind: 'db', x: 645, y: 120, tone: 'olive', status: 'normal', badge: '8 M/día' },
        {
          id: 'fees',
          label: 'Cuenta comisiones',
          sublabel: 'Una sola fila',
          kind: 'db',
          x: 645,
          y: 320,
          tone: 'coral',
          status: 'hot',
          badge: 'CALIENTE',
          inspector: {
            role: 'Recibe una entrada por cada pago de toda la plataforma: es la fila más disputada del sistema.',
            analogy: 'La única caja registradora donde todos los vendedores deben dejar la comisión: se forma fila aunque haya poca gente por vendedor.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '~20/s promedio' },
        { id: 'e2', from: 'api', to: 'ledger', type: 'request', label: '~4 entradas/pago' },
        { id: 'e3', from: 'api', to: 'fees', type: 'error', label: 'Todos aquí' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 180, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, parallelWithPrev: true, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: crear, capturar, consultar y reembolsar, todo con Idempotency-Key',
      paragraphs: [
        'POST /payments con {order_id, amount_minor: 2000, currency: "USD", capture: "manual"} y la cabecera Idempotency-Key responde 201 {payment_id, status: "AUTORIZADO"}. Repetirla con la misma clave devuelve el mismo pago, nunca un segundo cobro. Los códigos ante una clave en curso o reutilizada con otro cuerpo son los que ya viste en el caso de reservas.',
        'Separar autorización y captura: autorizar es pedirle al banco del comprador que aparte el monto en su tarjeta, sin moverlo; capturar es cobrar de verdad lo autorizado. POST /payments/{id}/capture, con su propia clave, captura todo o una parte. En Stripe se pide con capture_method=manual y el pago espera en requires_capture (documentación de Stripe, 2026).',
        'POST /payments/{id}/refunds con {amount_minor} e Idempotency-Key crea un reembolso total o parcial; nunca puede superar lo capturado menos lo ya reembolsado. GET /payments/{id} devuelve el estado y su historial. GET /accounts/{id}/balance devuelve el saldo del vendedor calculado desde el ledger, nunca un número escrito a mano.',
        'POST /webhooks/psp lo llama la pasarela: verifica la firma, guarda el evento crudo con su event_id como clave única y responde 2xx enseguida; un worker lo procesa después. Stripe reintenta hasta 3 días, no garantiza el orden y puede repetir un evento: recomienda registrar los event IDs ya procesados (documentación de Stripe, 2026).',
      ],
      why: 'Separar autorizar de capturar resuelve un problema viejo del pago con tarjeta: el monto final o la entrega se conocen después de la compra. Stripe pone el ejemplo del hotel, que autoriza el total antes de la llegada y captura cuando el huésped se va, y advierte que algunos estados de cuenta no distinguen una autorización de un cobro, lo que confunde a los clientes (Stripe, 2026). La clave de idempotencia protege cada paso.',
      callout: {
        kind: 'idea',
        title: 'Qué guarda Stripe con tu clave',
        text: 'En la API v1 de Stripe la clave admite hasta 255 caracteres y se conserva al menos 24 horas; si la reutilizas con otros parámetros responde error. Guarda el código y el cuerpo de la primera respuesta, incluso un 500, y los repite en cada reintento con esa clave (Stripe, «Idempotent requests», 2026).',
      },
      whenNotToUse:
        'No separes autorización y captura si entregas en el acto (un producto digital, una recarga): capturar de inmediato es más simple y evita autorizaciones que vencen sin cobrarse. Sepáralas cuando el monto final o la entrega se confirman después: un hotel, un marketplace que espera que el vendedor acepte el pedido, un viaje cuyo precio depende del recorrido.',
      infoCard: {
        title: 'Contrato de la API',
        rows: [
          { label: 'POST /payments', value: '201 · Idempotency-Key obligatoria', highlight: 'good' },
          { label: 'POST /capture', value: 'Total o parcial · 1 vez', highlight: 'warn' },
          { label: 'POST /refunds', value: '≤ capturado − reembolsado' },
          { label: 'POST /webhooks/psp', value: 'Firma + 2xx rápido + event_id único' },
        ],
      },
      hudPills: [
        { label: 'Reintento seguro', value: 'Idempotency-Key', tone: 'olive' },
        { label: 'Cobro', value: 'Autorizar → capturar', tone: 'blue' },
      ],
      diagramNote: 'La app reintenta con la misma clave; la pasarela autoriza y avisa por webhook, quizá dos veces y fuera de orden',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'App Comprador', sublabel: 'Reintenta con la clave', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Pagos',
          sublabel: 'Contrato explícito',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'IDEMPOTENTE',
          inspector: {
            role: 'Recibe cobros, capturas, reembolsos y webhooks; cada escritura se reconoce por su clave.',
            analogy: 'La caja de un banco que sella tu comprobante con un número: si vuelves con el mismo número, te muestran el mismo sello, no te cobran otra vez.',
            samplePayload: 'POST /payments · Idempotency-Key: 4c1e… → 201 {"payment_id":"pay_9","status":"AUTORIZADO"}',
          },
        },
        { id: 'psp', label: 'PSP (pasarela)', sublabel: 'capture_method=manual', kind: 'service', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'inbox', label: 'Inbox webhooks', sublabel: 'event_id UNIQUE', kind: 'queue', x: 645, y: 320, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST + Key' },
        { id: 'e2', from: 'api', to: 'psp', type: 'request', label: 'Autorizar' },
        { id: 'e3', from: 'psp', to: 'inbox', type: 'event', label: 'Webhook ×N' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: entradas inmutables, en centavos enteros y con su moneda',
      paragraphs: [
        'Tres tablas forman el ledger. accounts(account_id, owner, currency, normal_balance, allow_negative): cada vendedor, la cuenta de comisiones de la plataforma y el dinero en tránsito en el PSP tienen la suya. transactions(tx_id, kind, payment_id, idempotency_key UNIQUE, reverses_tx_id, created_at): un movimiento con significado de negocio.',
        'entries(entry_id, tx_id, account_id, direction, amount_minor BIGINT CHECK (amount_minor > 0), currency): cada línea de una transacción, con dirección débito o crédito. Una transacción tiene 2 o más entradas y, por cada moneda, la suma de débitos debe igualar la de créditos (Modern Treasury, «Accounting for Developers, Part II», act. 2025). Si no cuadra, se rechaza entera.',
        'Ejemplo: un pago de 20.00 USD con 10% de comisión se captura como UNA transacción con tres entradas: débito 2,000 a «PSP por cobrar», crédito 1,800 a «vendedor 42» y crédito 200 a «comisiones». 2,000 = 1,800 + 200: la suma con signo es cero. Si un porcentaje deja fracciones de centavo, una regla escrita decide a qué cuenta va el centavo sobrante.',
        '¿Por qué enteros? En binario, 0.1 + 0.2 da 0.30000000000000004 (pruébalo en la consola de JavaScript): un float no representa exacta la mayoría de los decimales y los errores se acumulan. Stripe recibe los montos en la unidad menor de la moneda: 1099 son 10.99 USD, y en monedas sin decimales, 500 son 500 JPY (Stripe, 2026). Por eso cada monto viaja con su moneda.',
        'Inmutable y solo de agregar (append-only): las entradas nunca se actualizan ni se borran; quita los permisos de UPDATE y DELETE al usuario de la aplicación. El saldo se deriva con SUM de las entradas de la cuenta. Para leerlo rápido se materializa en account_balances(account_id, posted, pending, version), actualizado en la MISMA transacción de BD que inserta las entradas.',
      ],
      why: 'Los errores de redondeo binario tienen una historia trágica: el 25 de febrero de 1991, en Dhahran, una batería Patriot no interceptó un misil Scud porque su reloj sumaba décimas de segundo y 0.1 no es exacto en binario; tras unas 100 horas encendida acumulaba un error de 0.34 s, y murieron 28 soldados (GAO, 1992). En dinero el error por operación es diminuto, pero se acumula igual.',
      commonMistake:
        'Guardar el dinero como FLOAT o DOUBLE «porque tiene decimales», o modelar el saldo como una columna que se cambia con UPDATE … SET saldo = saldo + x sin ninguna entrada que lo explique. Pierdes centavos por redondeo, pierdes la historia y, si dos procesos lo hacen a la vez sin bloqueo, pierdes también actualizaciones.',
      whenNotToUse:
        'Materializar saldos no siempre hace falta: si una cuenta tiene pocas entradas, un SUM con índice por account_id basta y no hay dos lugares que mantener sincronizados. Materializa cuando el saldo se lee muy seguido o cuando necesitas bloquearlo para impedir negativos (paso 6).',
      infoCard: {
        title: 'Tablas y su porqué',
        rows: [
          { label: 'entries', value: 'Append-only · BIGINT > 0 · moneda', highlight: 'good' },
          { label: 'transactions', value: 'idempotency_key UNIQUE · reverses_tx_id' },
          { label: 'account_balances', value: 'Saldo materializado en la misma TX' },
          { label: 'FLOAT / DOUBLE', value: 'Prohibido para dinero', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Montos', value: 'Enteros (unidad menor)', tone: 'olive' },
        { label: 'Entradas', value: 'Solo INSERT', tone: 'blue' },
      ],
      diagramNote: 'Una transacción contable agrupa entradas que suman cero; el saldo es una consecuencia, no un dato editable',
      changedNodeIds: ['entries'],
      nodes: [
        { id: 'api', label: 'Servicio Ledger', sublabel: 'Valida Σ = 0', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'tx', label: 'transactions', sublabel: 'Clave única', kind: 'db', x: 390, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'entries',
          label: 'entries',
          sublabel: 'Solo INSERT',
          kind: 'db',
          x: 645,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          badge: 'APPEND-ONLY',
          inspector: {
            role: 'Guarda cada línea de cada transacción con su dirección, monto entero y moneda; nunca se edita.',
            analogy: 'Las hojas numeradas de un libro de actas: se agregan al final y ninguna se arranca.',
            samplePayload: "(e-9001, tx-501, 'vendedor_42', 'credit', 1800, 'USD')",
          },
        },
        { id: 'bal', label: 'account_balances', sublabel: 'posted · pending', kind: 'db', x: 645, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'tx', type: 'request', label: 'INSERT tx' },
        { id: 'e2', from: 'tx', to: 'entries', type: 'request', label: '3 entradas' },
        { id: 'e3', from: 'tx', to: 'bal', type: 'event', label: 'Misma TX' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: el ledger es la fuente de verdad y todos los demás lo escuchan',
      paragraphs: [
        'Componentes: la API de Pagos sin estado tras un balanceador; el servicio de Ledger con su PostgreSQL Multi-AZ, fuente de verdad del dinero; el PSP externo, que habla con las redes de tarjetas; un inbox de webhooks con su cola y workers; el relay del Outbox hacia Kafka; y un job diario de conciliación.',
        'Recorrido: (1) la API registra el pago como CREADO y pide al PSP que autorice, con una clave de idempotencia derivada del payment_id; (2) la respuesta o el webhook confirman la autorización; (3) al capturar, el Ledger escribe en UNA transacción de BD las entradas contables, el nuevo estado del pago y el evento «pago_capturado» en outbox.',
        '(4) El relay publica el evento en Kafka y lo consumen, cada uno con su deduplicación, los servicios de notificaciones, pedidos y analítica. Nadie más escribe en el ledger: los demás servicios le piden movimientos a su API, que valida la partida doble. Así hay un único lugar donde la invariante puede romperse, y es ahí donde la vigilas.',
        '(5) Cada día el PSP entrega un reporte de liquidación: qué cobró, qué comisión se quedó y cuánto depositará en tu banco. El job de conciliación lo compara línea a línea con el ledger, como en el caso de reservas pero con montos: un cobro sin transacción, una transacción sin cobro o una diferencia de un centavo abren una alerta con responsable.',
      ],
      why: 'Si cada servicio guarda su propia versión del dinero (pedidos con su total, pagos con su estado, finanzas con su planilla), el día que no coinciden nadie sabe cuál está bien. Un ledger central de partida doble convierte esa discusión en una consulta: las entradas de cada transacción deben sumar cero, y si no suman, el error tiene número de transacción.',
      callout: {
        kind: 'warning',
        title: 'Nunca llames al PSP dentro de una transacción de BD',
        text: 'Una transacción abierta mientras esperas a la red retiene bloqueos y conexiones: si el PSP tarda varios segundos, tu pool de conexiones se agota. Llama fuera, guarda el resultado después en una transacción corta y deja que el Outbox y la conciliación cierren los huecos.',
      },
      hudPills: [
        { label: 'Verdad', value: 'Ledger (PostgreSQL)', tone: 'olive' },
        { label: 'Avisar', value: 'Outbox → Kafka', tone: 'blue' },
        { label: 'Cuadrar', value: 'Conciliación diaria', tone: 'amber' },
      ],
      diagramNote: 'La API cobra en el PSP fuera de toda transacción; el Ledger escribe entradas + evento juntos; Kafka reparte el aviso',
      changedNodeIds: ['ledger'],
      simPreset: { scenarioKind: 'outbox', qps: 600, replicas: 3, cacheEnabled: false, outboxEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'client', label: 'Comprador', sublabel: 'App o web', kind: 'client', x: 95, y: 215, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: 'N réplicas sin estado', kind: 'api', x: 290, y: 215, tone: 'blue', status: 'normal' },
        { id: 'psp', label: 'PSP externo', sublabel: 'Autoriza / captura', kind: 'service', x: 485, y: 110, tone: 'lavender', status: 'normal' },
        {
          id: 'ledger',
          label: 'Ledger Multi-AZ',
          sublabel: 'Entradas + outbox',
          kind: 'db',
          x: 635,
          y: 215,
          tone: 'olive',
          status: 'highlighted',
          badge: 'VERDAD',
          inspector: {
            role: 'Único lugar que escribe movimientos de dinero; publica sus eventos mediante Outbox.',
            analogy: 'El contador de la empresa: todos le pasan comprobantes, pero solo él escribe en el libro.',
          },
        },
        { id: 'kafka', label: 'Kafka', sublabel: 'pago_capturado', kind: 'queue', x: 485, y: 325, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Pagar' },
        { id: 'e2', from: 'api', to: 'psp', type: 'request', label: 'Capturar' },
        { id: 'e3', from: 'api', to: 'ledger', type: 'request', label: 'Registrar' },
        { id: 'e4', from: 'ledger', to: 'kafka', type: 'event', label: 'Relay', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 320 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: estados del pago, idempotencia de punta a punta, reversos y bloqueo por cuenta',
      paragraphs: [
        'El pago es una máquina de estados como la del asiento, ahora con dinero: CREADO → AUTORIZADO → CAPTURADO → LIQUIDADO, más REEMBOLSADO (total o parcial) desde CAPTURADO o LIQUIDADO, y dos salidas: FALLIDO (el banco rechazó) y CANCELADO (anulaste la autorización o venció). Solo se avanza: un evento que pediría retroceder se registra y se ignora.',
        'Cada transición es un UPDATE condicional, como en reservas: UPDATE payments SET status = \'CAPTURADO\', version = version + 1 WHERE payment_id = :p AND status = \'AUTORIZADO\'. Cero filas significa que otro proceso ya movió el pago. Y cada transición que mueve dinero escribe sus entradas contables en la misma transacción de BD.',
        'Autorizar vs. capturar en el ledger: autorizar no mueve dinero, solo lo aparta; si lo anotas, va como monto pendiente (pending), separado de lo contabilizado (posted). En tarjetas online, Stripe indica que la autorización suele valer 7 días (Visa, en cobros iniciados por el comercio: 4 días y 18 horas); si vence sin captura, los fondos se liberan y el pago pasa a canceled (Stripe, 2026).',
        'Por eso un job revisa las autorizaciones a punto de vencer: o se capturan (si ya se entregó) o se cancelan a propósito. Capturar menos de lo autorizado libera el resto y, en la mayoría de los pagos, solo puedes capturar una vez: si capturas 15 de 20 USD, los 5 restantes ya no se pueden cobrar con esa autorización.',
        'Idempotencia de punta a punta, eslabón por eslabón: (1) la app envía Idempotency-Key y payments tiene UNIQUE(merchant_id, idempotency_key); (2) la llamada al PSP usa una clave derivada y estable, por ejemplo payment_id + ":capture"; (3) transactions tiene UNIQUE(idempotency_key) con el id del hecho que la originó; (4) el evento del Outbox lleva su id y cada consumidor deduplica.',
        'Basta un eslabón sin clave para cobrar dos veces. El caso típico: el worker genera una clave NUEVA en cada reintento hacia el PSP, y para la pasarela son dos cobros distintos. La clave debe nacer de algo que no cambia entre intentos (el payment_id y la operación) y guardarse antes del primer intento.',
        'Correcciones: un error contable nunca se arregla con UPDATE ni DELETE. Se escribe un asiento de reverso: una transacción nueva con las mismas entradas en dirección contraria, que apunta a la original (reverses_tx_id); después, si hace falta, la transacción correcta. La historia queda completa: qué se anotó, cuándo se anuló y por qué.',
        'Es la idea de la transacción compensatoria de las Sagas aplicada a cada centavo. TigerBeetle, una base de datos diseñada para ledgers, lo lleva al extremo: sus transferencias no se pueden modificar ni borrar después de creadas, y los errores se revierten con transferencias de corrección (documentación de TigerBeetle, 2026).',
        'Ojo: un reembolso NO es un reverso. El reembolso es un hecho de negocio nuevo (se devuelve dinero al comprador) con su propia transacción: débito al vendedor, crédito a «PSP por pagar». El reverso corrige una anotación equivocada. Mezclarlos borra la diferencia entre «el cliente devolvió el producto» y «nos equivocamos al anotar».',
        'Saldos que no pueden quedar en negativo: antes de debitar a un vendedor (un reembolso, un retiro a su banco) hay que comprobar el saldo y escribir sin que otro proceso se cuele entre ambos pasos. Opción pesimista: SELECT … FROM account_balances WHERE account_id IN (…) ORDER BY account_id FOR UPDATE; validas; insertas las entradas; actualizas saldos; COMMIT.',
        'Ordenar por account_id evita interbloqueos, igual que al apartar varios asientos. Opción optimista: UPDATE account_balances SET posted = posted - :x, version = version + 1 WHERE account_id = :a AND posted >= :x; cero filas = saldo insuficiente. TigerBeetle lo ofrece como bandera de cuenta, debits_must_not_exceed_credits: rechaza la transferencia que dejaría los débitos por encima de los créditos.',
      ],
      why: 'Pat Helland lo resumió en 2007 con el título de un artículo de su blog en MSDN, «Accountants Don\'t Use Erasers» (los contadores no usan borrador): en un sistema serio, cada cambio se registra como una entrada nueva y la historia nunca se sobrescribe. Las entradas inmutables y los asientos de reverso aplican esa regla, y la máquina de estados que solo avanza impide que un webhook viejo deshaga lo ocurrido.',
      callout: {
        kind: 'idea',
        title: 'Prueba de cordura en una consulta',
        text: "SELECT tx_id FROM entries GROUP BY tx_id, currency HAVING SUM(CASE direction WHEN 'debit' THEN amount_minor ELSE -amount_minor END) <> 0. Debe devolver cero filas siempre. Ejecútala como alerta periódica: si alguna vez devuelve algo, el dinero se creó o se destruyó.",
      },
      commonMistake:
        'Arreglar un abono duplicado con DELETE FROM entries WHERE … «porque fue un bug». El saldo queda bien hoy, pero el reporte que ya recibió el vendedor, la conciliación de ayer y la auditoría del año próximo dejan de cuadrar con todo. Corrige con un asiento de reverso y deja escrito el motivo.',
      infoCard: {
        title: 'Máquina de estados del pago',
        rows: [
          { label: 'Avance', value: 'CREADO → AUTORIZADO → CAPTURADO → LIQUIDADO', highlight: 'good' },
          { label: 'Desvíos', value: 'REEMBOLSADO · FALLIDO · CANCELADO' },
          { label: 'Autorización', value: '~7 días en tarjeta online (Stripe)', highlight: 'warn' },
          { label: 'Corrección', value: 'Asiento de reverso, nunca UPDATE', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Transición', value: 'UPDATE … WHERE status', tone: 'olive' },
        { label: 'Clave al PSP', value: 'payment_id:operación', tone: 'blue' },
        { label: 'Corrección', value: 'Reverso', tone: 'coral' },
      ],
      diagramNote: 'El worker captura con una clave estable; el pago avanza solo si estaba AUTORIZADO; el saldo del vendedor se bloquea antes de debitar',
      changedNodeIds: ['db', 'bal'],
      nodes: [
        { id: 'worker', label: 'Worker de pagos', sublabel: 'Reintenta igual', kind: 'service', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'payments + ledger',
          sublabel: 'UPDATE condicional',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'SOLO AVANZA',
          inspector: {
            role: 'Aplica cada transición solo si el estado actual es el esperado y escribe las entradas en la misma transacción.',
            analogy: 'Un formulario con casillas que solo se marcan en orden: no puedes marcar «liquidado» si «capturado» sigue en blanco.',
            samplePayload: "UPDATE payments SET status='CAPTURADO' WHERE payment_id='pay_9' AND status='AUTORIZADO' → 1 fila",
          },
        },
        { id: 'psp', label: 'PSP', sublabel: 'Key pay_9:capture', kind: 'service', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'bal', label: 'account_balances', sublabel: 'FOR UPDATE por cuenta', kind: 'db', x: 645, y: 320, tone: 'amber', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'worker', to: 'psp', type: 'request', label: 'Capturar + clave' },
        { id: 'e2', from: 'worker', to: 'db', type: 'request', label: 'Si AUTORIZADO' },
        { id: 'e3', from: 'db', to: 'bal', type: 'request', label: 'Bloqueo ordenado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'pay-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y 10×: ante la duda, consulta antes de reintentar',
      paragraphs: [
        'Timeout con el PSP: no sabes si cobró. Stripe lo dice explícito: tras un error de red, reintenta con la MISMA clave y los mismos parámetros dentro de las primeras 24 horas; si el resultado sigue sin conocerse, no reintentes ni con esa clave ni con otra: consulta el objeto, revisa los webhooks y concilia (Stripe, «Advanced error handling», 2026). Un 500 también es indeterminado.',
        'Webhooks duplicados: el event_id único del inbox los descarta. Desordenados: «capturado» puede llegar antes que «autorizado»; como la máquina de estados solo avanza, el atrasado se ignora. Si falta información, pide al PSP el estado actual del objeto en vez de confiar en el orden. Si cae tu API, el PSP reintenta; si cae el relay, los eventos esperan en outbox.',
        'Cuenta caliente: cada pago acredita «comisiones» y debita «PSP por cobrar», así que todas las transacciones tocan las mismas dos filas de saldo. Modern Treasury recomienda no poner bloqueos ni condiciones de saldo en esas cuentas: bloquea solo las de los usuarios, que tienen poco tráfico, y aplica las entradas de la cuenta caliente de forma asíncrona y en lote.',
        'Otra salida: partir la cuenta caliente en N subcuentas (comisiones_0 … comisiones_15) elegidas por hash del pago y sumarlas al leer el total. Es la misma idea del shard caliente: repartir una clave popular. A cambio, leer el saldo total cuesta N lecturas, y solo sirve para cuentas que no necesitan una validación de saldo al escribir.',
        'A 10× (supuesto: ~600 pagos/s sostenidos) particiona el ledger por account_id. El problema: una transacción toca cuentas de shards distintos y la partida doble exige que existan todas sus entradas o ninguna. Primera opción: ubicar juntas las cuentas que se mueven juntas, por ejemplo cada vendedor con su propia subcuenta de comisiones en el mismo shard.',
        'Segunda opción: transferencias en dos fases entre shards. Primero una entrada pendiente aparta el monto; luego se confirma (post) o se anula (void), y vence sola si nadie decide. TigerBeetle documenta este patrón como «two-phase transfers», con pending, post, void y timeout. Coordinar esas fases entre shards es una Saga con una cuenta puente donde el dinero espera en tránsito.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes mover dinero sin crearlo ni perderlo y explicar cada centavo. Lo que falta es el caso que más integra: un asistente que responde preguntas con los documentos de cada cliente. Junta casi todo el curso (colas, idempotencia, costos, seguridad y una compuerta de calidad antes de desplegar) y suma un riesgo nuevo: que un cliente vea los datos de otro.',
      },
      recapTable: {
        headers: ['Decisión', 'Alternativa descartada', 'Motivo', 'Fuente'],
        rows: [
          ['Ledger de partida doble como fuente de verdad', 'Una columna saldo editable en cada servicio', 'Cada centavo con origen y destino; Σ = 0 detecta errores', 'Modern Treasury, «Accounting for Developers» I y II (act. 2025)'],
          ['Entradas inmutables + asiento de reverso', 'UPDATE o DELETE para corregir', 'El error y su corrección quedan auditables', 'TigerBeetle, referencia «Transfer» (2026)'],
          ['Enteros en la unidad menor + moneda', 'FLOAT / DOUBLE', '0.1 + 0.2 ≠ 0.3 en binario', 'Stripe, «Supported currencies» (2026)'],
          ['Autorización y captura separadas', 'Capturar al crear el pedido', 'Cobrar solo lo entregado; la autorización vence (~7 días en tarjeta online)', 'Stripe, «Place a hold on a payment method» (2026)'],
          ['Clave estable en cada eslabón', 'Clave nueva por reintento', 'Una clave nueva es un cobro nuevo', 'Stripe, «Idempotent requests» (2026)'],
          ['Timeout: misma clave ≤ 24 h, luego consultar y conciliar', 'Reintentar con otra clave', 'El resultado es indeterminado', 'Stripe, «Advanced error handling» (2026)'],
          ['Inbox con event_id único + estados que solo avanzan', 'Confiar en entrega única y ordenada', 'Reintentos hasta 3 días, sin orden garantizado', 'Stripe, webhooks (2026)'],
          ['Outbox + conciliación diaria con el PSP', 'Publicar después del COMMIT', 'Ningún cobro sin transacción ni aviso', 'Lecciones de Outbox y de reservas'],
          ['Bloquear solo cuentas de usuario; cuenta caliente asíncrona o en subcuentas', 'FOR UPDATE sobre la cuenta de comisiones', 'Todas las transacciones harían fila en la misma fila', 'Modern Treasury, «Design a Ledger for Concurrency»'],
          ['Shard por account_id + dos fases entre shards', '2PC síncrono entre bases de datos', 'Pendiente → post o void, con vencimiento', 'TigerBeetle, «Two-Phase Transfers» (2026)'],
        ],
      },
      hudPills: [
        { label: 'Timeout', value: 'Consultar antes de reintentar', tone: 'coral' },
        { label: 'A 10×', value: 'Shard por account_id', tone: 'blue' },
      ],
      diagramNote: 'Timeout ambiguo: el worker reintenta con la misma clave y, si la duda sigue, consulta el estado y concilia',
      changedNodeIds: ['psp'],
      simPreset: { scenarioKind: 'outbox', qps: 600, replicas: 3, cacheEnabled: false, outboxEnabled: true, nodeFailure: true },
      nodes: [
        { id: 'worker', label: 'Worker de pagos', sublabel: 'Misma clave', kind: 'service', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'psp', label: 'PSP', sublabel: '¿Cobró o no?', kind: 'service', x: 390, y: 220, tone: 'lavender', status: 'hot', badge: 'TIMEOUT' },
        { id: 'ledger', label: 'Ledger', sublabel: 'Concilia', kind: 'db', x: 645, y: 220, tone: 'olive', status: 'highlighted', badge: 'Σ = 0' },
      ],
      edges: [
        { id: 'e1', from: 'worker', to: 'psp', type: 'error', label: 'Timeout → GET' },
        { id: 'e2', from: 'psp', to: 'ledger', type: 'response', label: 'Estado real' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 760, dwellMs: 360, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Idempotent requests',
      publisher: 'Stripe',
      year: 2026,
      url: 'https://docs.stripe.com/api/idempotent_requests',
      confidence: 'alta',
      note: 'Claves de hasta 255 caracteres, al menos 24 h, misma respuesta.',
    },
    {
      title: 'Advanced error handling',
      publisher: 'Stripe',
      year: 2026,
      url: 'https://docs.stripe.com/error-low-level',
      confidence: 'alta',
      note: 'Tras un error de red: reintentar con la misma clave o conciliar.',
    },
    {
      title: 'Place a hold on a payment method',
      publisher: 'Stripe',
      year: 2026,
      url: 'https://docs.stripe.com/payments/place-a-hold-on-a-payment-method',
      confidence: 'alta',
      note: 'Autorizar y capturar: ~7 días de vigencia y una captura.',
    },
    {
      title: 'Accounting for Developers, Part I',
      publisher: 'Modern Treasury',
      year: 2025,
      url: 'https://moderntreasury.com/journal/accounting-for-developers-part-i',
      confidence: 'media',
      note: 'Partida doble y saldos calculados desde transacciones inmutables.',
    },
    {
      title: 'Design a Ledger for Concurrency',
      publisher: 'Modern Treasury',
      year: 2026,
      url: 'https://docs.moderntreasury.com/ledgers/docs/handle-concurrency',
      confidence: 'media',
      note: 'Cuentas calientes: sin bloqueos ni condiciones de saldo en ellas.',
    },
    {
      title: 'Transfer',
      publisher: 'TigerBeetle',
      year: 2026,
      url: 'https://docs.tigerbeetle.com/reference/transfer/',
      confidence: 'alta',
      note: 'Transferencias inmutables y montos enteros de 128 bits.',
    },
  ],
}

export default lesson
