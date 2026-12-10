import type { Lesson } from '../types'

/**
 * Módulo 05 · Fiabilidad — lección NUEVA: multi-región y recuperación ante desastres (DR).
 * Se ubica entre `observabilidad-opentelemetry` (orden 13) y `chaos-engineering-resiliencia` (orden 25): se apoya en el SLO
 * y en las alertas por síntomas de observabilidad sin volver a explicarlos.
 * Fuentes: ver `references` (visibles para el alumno).
 * DDIA: cap. 5 en la 1.ª ed. (2017), cap. 6 en la 2.ª (2026).
 */
const lesson: Lesson = {
  id: 'multi-region-recuperacion-desastres',
  moduleId: '05-fiabilidad',
  levelId: 3,
  orderInModule: 15,
  template: 'v2',
  title: 'Multi-región y recuperación ante desastres (RPO/RTO)',
  summary:
    'Cae una región entera o alguien borra la base de datos: Multi-AZ no te salva. Qué son RPO y RTO, las cuatro estrategias de DR de menor a mayor costo (backup & restore, pilot light, warm standby, activo-activo), por qué un respaldo sin simulacro no vale y cuándo NO ir a multi-región.',
  durationMin: 14,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['balanceo-de-carga', 'replicacion-sharding-cap', 'consenso-quorum-lider', 'observabilidad-opentelemetry'],
  introducesTerms: [
    'DR',
    'Multi-región',
    'RPO',
    'RTO',
    'PITR',
    'Pilot light',
    'Warm standby',
    'Activo-activo',
    'Last-writer-wins',
    'Residencia de datos',
  ],
  relatedChallengeIds: ['reto-az-sesiones', 'audit-failover-sin-fencing'],
  youWillLearn: [
    'Por qué Multi-AZ y las réplicas no te protegen de una región caída ni de un borrado accidental',
    'Qué miden RPO (datos que puedes perder) y RTO (tiempo que puedes estar caído) y quién los decide',
    'Las cuatro estrategias de DR (backup & restore, pilot light, warm standby, activo-activo) y su costo',
    'Por qué un respaldo que nunca restauraste no cuenta y cómo hacer simulacros',
    'Qué complica el activo-activo (latencia, conflictos, residencia de datos) y cuándo NO ir a multi-región',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 700,
    replicas: 3,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: true,
    protocol: 'REST',
    multiAz: true,
  },
  mission: {
    title: 'Mini-misión: Cae la región principal en plena hora pico',
    goalText:
      'Con 700 QPS cae la región donde vive tu sistema. Mantén la caída activa y logra 0% de errores, 0% de datos en riesgo y un costo didáctico menor a 450 USD/mes.',
    hint: 'Con 2 réplicas en una sola región, la caída se lleva una y la otra se ahoga. Enciende la región de respaldo (una copia caliente en otra región, lista para recibir el tráfico) y sube a 3 réplicas; sobredimensionar a 5 rompe el presupuesto.',
    initialSim: {
      scenarioKind: 'general',
      qps: 700,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      multiAz: false,
    },
    levers: ['multiAz'],
    leverLabels: {
      multiAz: {
        label: 'Región de respaldo (warm standby)',
        desc: 'Copia caliente en otra región que recibe el tráfico si cae la principal',
      },
    },
    solutionHintPatch: { replicas: 3, multiAz: true },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        Boolean(p.multiAz) &&
        res.errorRatePct === 0 &&
        res.consistencyRiskPct === 0 &&
        res.monthlyCostUsd < 450,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Región de respaldo: ${p.multiAz ? 'ON' : 'OFF'} · Datos en riesgo: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · Costo: ${res.monthlyCostUsd} USD/mes`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'dr-1',
      shortTitle: 'El desastre',
      tag: 'PROBLEMA',
      title: 'Cae una región entera… o alguien borra la base de datos',
      paragraphs: [
        'Tus paneles ya te dicen en qué tramo de la tienda se pierde el tiempo. Pero un día se ponen en rojo todos a la vez: no falló una pieza, falló el lugar donde viven todas. Otro día todo se ve en verde y, aun así, la tabla de pedidos está vacía.',
        'Ya sabes repartir servidores y réplicas entre zonas (Multi-AZ): si se apaga un centro de datos, otra zona sigue atendiendo. Pero todas esas zonas pertenecen a la misma región, y hay desastres que se las llevan juntas: una falla regional de un servicio del proveedor o un cambio de configuración que se propaga a todas.',
        'El segundo desastre es más común y más traicionero: lo causa una persona o un bug. Un DELETE sin WHERE sobre la tabla de pedidos, una migración que corrompe una tabla, un ataque que cifra tus datos. La réplica copia el error en milisegundos, en todas las zonas: la replicación protege de máquinas que fallan, no de órdenes equivocadas.',
        'Prepararse para ambos casos se llama recuperación ante desastres (DR, disaster recovery): decidir cuántos datos puedes perder, cuánto puedes tardar en volver y desde qué copia volverás. A veces la respuesta incluye una segunda región (arquitectura multi-región); casi siempre incluye respaldos.',
      ],
      why: 'AWS distingue dos escalas: contra la pérdida de un centro de datos basta repartir el sistema en varias zonas de una región; contra un desastre que afecta a la región entera hay que planear la recuperación en otra. Y contra el error humano recomienda respaldo continuo de los datos (AWS, whitepaper de DR, 2021).',
      commonMistake:
        'Creer que las réplicas son respaldos. Una réplica es una copia en vivo: replica también el DROP TABLE. AWS lo dice explícitamente: aunque replicas datos entre regiones, igual debes respaldarlos, porque un borrado o una corrupción solo se deshace volviendo a un punto anterior (Eliot, AWS Architecture Blog, 2021).',
      hudPills: [
        { label: 'Multi-AZ', value: 'Protege de 1 zona caída', tone: 'olive' },
        { label: 'Borrado', value: 'Se replica a todas', tone: 'coral' },
      ],
      diagramNote: 'Abre el Simulador What-If: con la caída activa y sin copia en otra región, aparecen errores y datos en riesgo',
      changedNodeIds: ['db', 'replica'],
      simPreset: { scenarioKind: 'general', nodeFailure: true, multiAz: false, replicas: 2 },
      nodes: [
        {
          id: 'dev',
          label: 'Script de limpieza',
          sublabel: 'Corre en producción',
          kind: 'client',
          x: 95,
          y: 215,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Un error humano o un bug: la causa más común de pérdida de datos, y la que la replicación no detiene.',
            samplePayload: 'DELETE FROM pedidos; -- faltó el WHERE',
          },
        },
        { id: 'db', label: 'BD primaria', sublabel: 'Zona A', kind: 'db', x: 355, y: 95, tone: 'coral', status: 'hot', badge: 'DATOS BORRADOS' },
        {
          id: 'replica',
          label: 'Réplica',
          sublabel: 'Zona B · fiel al error',
          kind: 'db',
          x: 635,
          y: 215,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Copia cada cambio confirmado, incluido el borrado: sigue al día… con la tabla vacía.',
            analogy: 'Un espejo no te salva si rompes el jarrón: también muestra el jarrón roto.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'dev', to: 'db', type: 'error', label: 'DELETE sin WHERE' },
        { id: 'e2', from: 'db', to: 'replica', type: 'error', label: 'Replica el borrado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-2',
      shortTitle: 'RPO y RTO',
      tag: 'CLAVE',
      title: 'RPO y RTO: cuántos datos puedes perder y cuánto puedes tardar',
      paragraphs: [
        'El RPO (Recovery Point Objective) es la pérdida de datos máxima aceptable, medida en tiempo: cuánto puede pasar entre el último punto de recuperación y el desastre. El RTO (Recovery Time Objective) es la demora máxima aceptable entre la interrupción del servicio y su restauración (AWS, whitepaper de DR, 2021).',
        'Ejemplo: respaldas la base de datos cada noche a las 02:00 y el desastre ocurre a las 18:00. Vuelves a la copia de las 02:00 y pierdes 16 horas de pedidos; en el peor caso, casi 24. Ese es tu RPO real. Si descargar, restaurar y verificar esa copia te toma 6 horas, tu RTO real es de unas 6 horas.',
        'Como el SLO que viste en la lección de observabilidad, no los elige ingeniería sino el negocio. Una tienda online quizá tolere una hora caída, pero no perder pedidos ya cobrados: RPO de minutos. Un panel interno de reportes tolera un día de ambos. Cada minuto que le quitas al RPO o al RTO se paga con infraestructura y operación.',
      ],
      why: 'Sin cifras acordadas, nadie sabe qué estrategia pagar: el equipo sobredimensiona por miedo o descubre durante el incidente que «perder el día» era inaceptable. Por eso AWS define ambos objetivos como algo que fija la organización a partir del impacto en el negocio.',
      hudPills: [
        { label: 'RPO', value: 'Datos que puedes perder', tone: 'amber' },
        { label: 'RTO', value: 'Tiempo que puedes estar caído', tone: 'blue' },
      ],
      diagramNote: 'Lo que pasó entre el último respaldo y el desastre se pierde (RPO); lo que tardas en volver es el RTO',
      changedNodeIds: ['crash'],
      nodes: [
        { id: 'backup', label: 'Último respaldo', sublabel: '02:00', kind: 'storage', x: 115, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'crash',
          label: 'Desastre',
          sublabel: '18:00',
          kind: 'service',
          x: 385,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'CAÍDA',
          inspector: {
            role: 'El momento del desastre: separa los datos que se pierden (hacia atrás) del tiempo de recuperación (hacia adelante).',
            analogy: 'Si tu último guardado del juego fue hace 16 horas, pierdes ese avance (RPO); lo que tardas en volver a jugar es el RTO.',
          },
        },
        { id: 'restored', label: 'Servicio restaurado', sublabel: '00:00 del día siguiente', kind: 'api', x: 650, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'backup', to: 'crash', type: 'error', label: 'RPO: 16 h perdidas' },
        { id: 'e2', from: 'crash', to: 'restored', type: 'request', label: 'RTO: 6 h caído' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 750, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-3',
      shortTitle: 'Backup y pilot light',
      tag: 'TÉCNICA',
      title: 'Estrategias baratas: backup & restore y pilot light',
      paragraphs: [
        'El whitepaper de DR de AWS ordena cuatro estrategias de menor a mayor costo y complejidad. Cuanto más arriba subes, menores son el RPO y el RTO que puedes cumplir, y mayor la factura. En este paso verás las dos más baratas; en el siguiente, las dos más caras.',
        'Backup & restore: copias periódicas guardadas en otra región, y ante el desastre recreas servidores y bases de datos desde cero. Es la más barata y la más lenta para volver. Si además archivas continuamente el log de transacciones, tienes PITR (point-in-time recovery): restaurar al segundo anterior al DELETE, no solo a la copia de anoche.',
        'Pilot light («llama piloto», como la de un calentador a gas): en la región de respaldo los datos ya se replican en vivo, pero los servidores de aplicación están apagados. Al declarar el desastre los enciendes y escalas. Pagas poco mientras tanto y el RPO es bajo; el RTO es lo que tarde todo en arrancar.',
      ],
      why: 'Un respaldo nocturno deja hasta un día de datos perdidos, y por eso los motores de bases de datos agregaron el archivado continuo del log de transacciones. GitLab, tras su incidente de 2017, se comprometió justamente a activar PITR y archivado continuo en PostgreSQL (postmortem de GitLab, 2017).',
      commonMistake:
        'Guardar los respaldos en la misma cuenta y la misma región que producción. Una credencial robada, un ataque que cifra datos o un error de automatización borra la base de datos y sus copias a la vez. Mantén al menos una copia aislada: otra región y otra cuenta con permisos separados.',
      hudPills: [
        { label: 'Backup & restore', value: 'Barato · lento', tone: 'amber' },
        { label: 'Pilot light', value: 'Datos vivos · app apagada', tone: 'blue' },
      ],
      diagramNote: 'La región principal envía respaldos y replica datos en vivo; la app de la región de respaldo espera apagada',
      changedNodeIds: ['drdb', 'drapp'],
      nodes: [
        { id: 'prim', label: 'Región principal', sublabel: 'BD + app', kind: 'db', x: 130, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'backups',
          label: 'Respaldos',
          sublabel: 'Otra región y cuenta',
          kind: 'storage',
          x: 400,
          y: 110,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Copias completas más el log de transacciones archivado: permiten volver a cualquier segundo dentro de la retención (PITR).',
            samplePayload: 'Restaurar a: 17:59:58 (dos segundos antes del DELETE)',
          },
        },
        { id: 'drdb', label: 'BD de respaldo', sublabel: 'Replica en vivo', kind: 'db', x: 400, y: 330, tone: 'lavender', status: 'highlighted' },
        {
          id: 'drapp',
          label: 'App de respaldo',
          sublabel: 'Apagada (llama piloto)',
          kind: 'api',
          x: 660,
          y: 220,
          tone: 'neutral',
          status: 'dimmed',
          inspector: {
            role: 'Servidores definidos pero apagados o en cero: se encienden y escalan solo al declarar el desastre.',
            analogy: 'La llama piloto del calentador: casi no gasta, pero permite encender el fuego completo rápido.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'prim', to: 'backups', type: 'event', label: 'Copia + log' },
        { id: 'e2', from: 'prim', to: 'drdb', type: 'event', label: 'Replica datos' },
        { id: 'e3', from: 'drdb', to: 'drapp', type: 'request', label: 'Se enciende al activar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-4',
      shortTitle: 'Warm standby y activo-activo',
      tag: 'TÉCNICA',
      title: 'Estrategias caras: warm standby y multi-site activo-activo',
      paragraphs: [
        'Warm standby («reserva tibia»): en la región de respaldo corre una copia completa del sistema, pero pequeña, ya recibiendo datos y capaz de atender tráfico. Al declarar el desastre solo la escalas y le mandas los usuarios. El RTO baja respecto a pilot light; a cambio, pagas servidores encendidos todo el año.',
        'Multi-site activo-activo: dos o más regiones atienden usuarios al mismo tiempo. Si una cae, el DNS o un balanceador global manda todo el tráfico a las demás. AWS indica que puede llevar el RTO casi a cero en la mayoría de los desastres, y también que es la estrategia más compleja y costosa.',
        'Incluso en activo-activo, un DELETE o una corrupción se replican a todas las regiones. AWS aclara que recuperarse de datos corruptos siempre tiene RPO y RTO mayores que cero: los respaldos y el PITR siguen siendo obligatorios en cualquier estrategia.',
      ],
      why: 'Reconstruir desde respaldos es la estrategia menos eficiente para el RTO (Eliot, AWS Architecture Blog, 2021): crear servidores, restaurar datos y verificarlos lleva horas. Cuando cada hora caída cuesta más que mantener servidores encendidos todo el año, pagar una copia viva sale más barato que esperar.',
      callout: {
        kind: 'idea',
        title: 'En el simulador',
        text: 'La palanca «Región de respaldo» representa una copia caliente en otra región: la misma idea que Multi-AZ, con más distancia, más latencia y más costo. Prueba la caída con y sin ella y mira los errores y la factura.',
      },
      infoCard: {
        title: 'Cuatro estrategias (AWS, 2021)',
        rows: [
          { label: 'Backup & restore', value: 'Costo mínimo · RTO más alto', highlight: 'warn' },
          { label: 'Pilot light', value: 'Datos vivos · app apagada', highlight: 'warn' },
          { label: 'Warm standby', value: 'Copia pequeña encendida', highlight: 'good' },
          { label: 'Activo-activo', value: 'RTO casi cero · costo máximo', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Warm standby', value: 'Copia chica encendida', tone: 'blue' },
        { label: 'Activo-activo', value: 'RTO ≈ 0 · máximo costo', tone: 'olive' },
      ],
      diagramNote: 'Dos regiones atienden a la vez; si una cae, el DNS global manda todo el tráfico a la otra',
      changedNodeIds: ['regB'],
      simPreset: { scenarioKind: 'general', nodeFailure: true, multiAz: true, replicas: 3 },
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'Dos continentes', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'dns',
          label: 'DNS global',
          sublabel: 'Health checks por región',
          kind: 'dns',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Responde con la región sana más cercana; si una región falla sus chequeos, deja de enviarle usuarios.',
          },
        },
        { id: 'regA', label: 'Región A', sublabel: 'Caída', kind: 'api', x: 645, y: 120, tone: 'coral', status: 'down', badge: 'CAÍDA ×' },
        { id: 'regB', label: 'Región B', sublabel: 'Absorbe todo', kind: 'api', x: 645, y: 320, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'dns', type: 'request', label: '¿A dónde voy?' },
        { id: 'e2', from: 'dns', to: 'regA', type: 'error', label: 'Fuera de rotación', dashed: true },
        { id: 'e3', from: 'dns', to: 'regB', type: 'response', label: 'Todo el tráfico' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-5',
      shortTitle: 'Respaldos sin probar',
      tag: 'PROBLEMA',
      title: 'Un respaldo que nunca restauraste es solo una hipótesis',
      paragraphs: [
        'GitLab.com, 31 de enero de 2017: intentando arreglar la replicación, un ingeniero borró por error el directorio de datos de la base de datos primaria; se perdieron unos 300 GB antes de detenerlo. Al buscar respaldos, descubrieron que los volcados diarios estaban vacíos desde hacía tiempo.',
        'El script usaba pg_dump 9.2 contra PostgreSQL 9.6 y fallaba; las alertas de esa falla se enviaban por correo y el servidor de correo las rechazaba. Las instantáneas de disco nunca se habían activado. Restauraron desde una copia de unas 6 horas que existía por casualidad, tras unas 18 horas de caída (postmortem de GitLab, 2017).',
        'La solución es un simulacro de restauración: con frecuencia, y mejor automatizado, restauras el último respaldo en un entorno aparte, verificas que arranca y que los datos tienen sentido (conteos, sumas de control) y anotas cuánto tardó y de qué hora es el último dato: tu RTO y tu RPO reales, no los del documento.',
      ],
      why: 'El postmortem de GitLab señala que el procedimiento de respaldo no se probaba porque nadie era su responsable. Se comprometieron a probar automáticamente la restauración y a asignar un dueño de la durabilidad de los datos. AWS lo resume así: la única recuperación que funciona es la que pruebas con frecuencia.',
      commonMistake:
        'Vigilar que el trabajo de respaldo «terminó bien» en vez de que el archivo tenga datos y se pueda restaurar. Un respaldo de 0 bytes también termina sin errores. Aplica lo que viste en observabilidad: vigila el resultado que importa (una copia que se puede restaurar), no una señal indirecta, y comprueba que alguien recibe la alerta; en GitLab nadie la recibía. Y practica el failover completo de región, no solo la restauración: los caminos que nunca se recorren se oxidan.',
      hudPills: [
        { label: 'Respaldos', value: 'Vacíos sin que nadie lo notara', tone: 'coral' },
        { label: 'Simulacro', value: 'Mide RPO y RTO reales', tone: 'olive' },
      ],
      diagramNote: 'El simulacro restaura el respaldo en un entorno aparte y mide lo que de verdad tardas y pierdes',
      changedNodeIds: ['drill'],
      nodes: [
        { id: 'job', label: 'Trabajo de respaldo', sublabel: 'pg_dump diario', kind: 'service', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'bucket', label: 'Bucket de respaldos', sublabel: '¿Tiene datos?', kind: 'storage', x: 390, y: 220, tone: 'lavender', status: 'normal', badge: '0 bytes' },
        {
          id: 'drill',
          label: 'Simulacro',
          sublabel: 'Restaura en entorno aparte',
          kind: 'db',
          x: 650,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Restaura el último respaldo, verifica conteos y sumas de control y registra cuánto tardó y de cuándo es el último dato.',
            analogy: 'El simulacro de incendio: no esperas al incendio real para saber si la salida de emergencia abre.',
            samplePayload: 'restore OK · 2.1 M pedidos · último dato 01:59 · duración 47 min',
          },
        },
        { id: 'owner', label: 'Responsable', sublabel: 'Recibe el informe', kind: 'client', x: 650, y: 330, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'job', to: 'bucket', type: 'event', label: 'Sube copia' },
        { id: 'e2', from: 'bucket', to: 'drill', type: 'request', label: 'Restaura cada mes' },
        { id: 'e3', from: 'drill', to: 'owner', type: 'response', label: 'RPO y RTO medidos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-6',
      shortTitle: 'Costo del activo-activo',
      tag: 'CLAVE',
      title: 'Activo-activo: latencia, conflictos de escritura y residencia de datos',
      paragraphs: [
        'Latencia: si cada escritura debe confirmarse en otra región antes de responder, pagas un viaje entre regiones en cada operación. Si no espera y replica después, la otra región va atrás y un failover pierde esos últimos datos. GitHub (2018) lo sufrió: sus apps de la costa este no toleraban escribir en bases de datos de la costa oeste.',
        'Conflictos: si dos regiones aceptan escrituras sobre el mismo registro, pueden chocar. Ana cambia su dirección desde Europa y, a la vez, desde América. Con last-writer-wins gana la escritura con marca de tiempo mayor y la otra se descarta en silencio (Kleppmann, DDIA cap. 5, 2017; cap. 6 en la 2.ª ed., 2026); y ya viste que los relojes no son fiables.',
        'Lo más usado es evitar el conflicto: cada usuario tiene una región «hogar» donde se escriben sus datos, y las demás solo los leen. Además está la residencia de datos: leyes como el RGPD europeo (2016) limitan enviar datos personales fuera del Espacio Económico Europeo, así que replicarlo todo a todas partes puede no estar permitido.',
      ],
      why: 'GitHub lo vivió en 2018: un corte de red de 43 segundos llevó a promover una base de datos primaria en la otra costa, y quedaron escrituras en ambos lados que no se habían replicado. Reconciliarlas sin perder datos de los usuarios mantuvo el servicio degradado alrededor de un día (GitHub, 2018).',
      whenNotToUse:
        'La mayoría de productos no necesita multi-región. Multi-AZ, respaldos en otra región con PITR y simulacros periódicos cubren los desastres frecuentes por una fracción del costo. Ve a multi-región cuando tu RTO acordado sea menor de lo que tardas en reconstruir, o cuando tus usuarios y tus leyes estén en varios continentes.',
      hudPills: [
        { label: 'Conflicto', value: 'Misma fila, 2 regiones', tone: 'coral' },
        { label: 'Salida', value: 'Región hogar por usuario', tone: 'olive' },
      ],
      diagramNote: 'Ana escribe en dos regiones a la vez; last-writer-wins conserva una dirección y tira la otra sin avisar',
      changedNodeIds: ['lww'],
      nodes: [
        { id: 'ana', label: 'Ana', sublabel: 'Dos dispositivos', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'eu', label: 'Región Europa', sublabel: 'dir = Madrid', kind: 'db', x: 400, y: 110, tone: 'lavender', status: 'normal' },
        { id: 'am', label: 'Región América', sublabel: 'dir = Lima', kind: 'db', x: 400, y: 330, tone: 'lavender', status: 'normal' },
        {
          id: 'lww',
          label: 'Last-writer-wins',
          sublabel: 'Gana la hora mayor',
          kind: 'service',
          x: 660,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: '1 ESCRITURA PERDIDA',
          inspector: {
            role: 'Resuelve el choque quedándose con la marca de tiempo mayor: simple, pero descarta la otra escritura sin avisar.',
            analogy: 'Dos personas editan la misma nota en papel: se guarda la última que llegó y la otra se tira a la basura.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'ana', to: 'eu', type: 'request', label: 'Madrid' },
        { id: 'e2', from: 'ana', to: 'am', type: 'request', label: 'Lima' },
        { id: 'e3', from: 'eu', to: 'lww', type: 'event', label: '10:00:01' },
        { id: 'e4', from: 'am', to: 'lww', type: 'event', label: '10:00:02 gana' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'fail', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'dr-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: fija RPO y RTO, elige la estrategia más barata que los cumpla y ensáyala',
      paragraphs: [
        'Las réplicas protegen de máquinas caídas; los respaldos, de errores humanos. Acuerda con el negocio el RPO y el RTO, elige la estrategia de DR más barata que los cumpla y mide en simulacros si de verdad los cumples. Solo si no alcanza, sube a multi-región y asume sus conflictos y su costo.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes decidir cuántos pedidos puede perder tu tienda y cuánto puede tardar en volver tras un desastre. Lo que falta es comprobar que todas las defensas del módulo funcionan de verdad, y no solo en el papel. En la siguiente lección las pondrás a prueba provocando fallos a propósito, con el daño acotado.',
      },
      recapTable: {
        headers: ['Estrategia o práctica', 'RPO / RTO', 'Costo y complejidad', 'Fuente'],
        rows: [
          ['Backup & restore (+ PITR)', 'RTO alto; RPO según frecuencia o log archivado', 'Mínimo', 'AWS, whitepaper de DR (2021); Eliot (2021)'],
          ['Pilot light', 'RPO bajo; RTO = tiempo de encender la app', 'Bajo', 'AWS, whitepaper de DR (2021)'],
          ['Warm standby', 'RTO menor: solo hay que escalar', 'Medio: servidores siempre encendidos', 'AWS, whitepaper de DR (2021)'],
          ['Multi-site activo-activo', 'RTO casi cero en la mayoría de desastres', 'Máximo: conflictos, latencia, leyes', 'AWS (2021); Kleppmann, DDIA cap. 5 (2017); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 6'],
          ['Respaldos sin simulacro', 'Desconocidos hasta el desastre', 'Gratis… hasta que fallan', 'Postmortem de GitLab (2017)'],
          ['Simulacro de restauración', 'Mide el RPO y el RTO reales', 'Bajo y automatizable', 'AWS, «Testing disaster recovery» (2021)'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'RPO/RTO → estrategia → simulacro', tone: 'olive' }],
      nodes: [
        { id: 'biz', label: 'Negocio', sublabel: 'Fija RPO y RTO', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'prim', label: 'Producción', sublabel: 'Multi-AZ', kind: 'api', x: 330, y: 220, tone: 'blue', status: 'normal' },
        { id: 'backups', label: 'Respaldos + PITR', sublabel: 'Otra región y cuenta', kind: 'storage', x: 540, y: 120, tone: 'olive', status: 'highlighted' },
        { id: 'drill', label: 'Simulacro', sublabel: 'Cada mes', kind: 'db', x: 660, y: 310, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'biz', to: 'prim', type: 'request', label: 'Objetivos' },
        { id: 'e2', from: 'prim', to: 'backups', type: 'event', label: 'Copia + log' },
        { id: 'e3', from: 'backups', to: 'drill', type: 'response', label: 'Restaura y mide' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Disaster Recovery of Workloads on AWS: Recovery in the Cloud',
      publisher: 'Amazon Web Services',
      year: 2021,
      url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html',
      confidence: 'alta',
      note: 'RPO, RTO y las cuatro estrategias de DR en orden de costo.',
    },
    {
      title: 'Disaster Recovery (DR) Architecture on AWS, Part I: Strategies for Recovery in the Cloud',
      publisher: 'AWS Architecture Blog (S. Eliot)',
      year: 2021,
      url: 'https://aws.amazon.com/blogs/architecture/disaster-recovery-dr-architecture-on-aws-part-i-strategies-for-recovery-in-the-cloud/',
      confidence: 'media',
      note: 'Aunque repliques entre regiones, igual debes respaldar.',
    },
    {
      title: 'Postmortem of database outage of January 31',
      publisher: 'GitLab',
      year: 2017,
      url: 'https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/',
      confidence: 'alta',
      note: 'Respaldos vacíos sin que nadie lo notara y unas 18 h de caída.',
    },
    {
      title: 'October 21 post-incident analysis',
      publisher: 'GitHub',
      year: 2018,
      url: 'https://github.blog/news-insights/company-news/oct21-post-incident-analysis/',
      confidence: 'alta',
      note: 'Latencia entre costas y escrituras sin replicar tras 43 s de corte.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: 'O\'Reilly (M. Kleppmann y C. Riccomini)',
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'Cap. 6: replicación multi-líder, conflictos y last-writer-wins.',
    },
    {
      title: 'Regulation (EU) 2016/679 (General Data Protection Regulation)',
      publisher: 'Unión Europea (EUR-Lex)',
      year: 2016,
      url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng',
      confidence: 'alta',
      note: 'Cap. V: transferencias de datos personales fuera del EEE.',
    },
  ],
}

export default lesson
