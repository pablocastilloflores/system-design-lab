export interface GlossaryEntry {
  term: string
  simple: string
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  DNS: {
    term: 'DNS (Domain Name System)',
    simple: 'La agenda telefónica de internet: convierte un nombre fácil (google.com) en su dirección IP numérica.',
  },
  TLS: {
    term: 'TLS (Cifrado en tránsito)',
    simple: 'El candado que cifra los mensajes entre tu navegador y el servidor para que nadie en la red pueda leerlos.',
  },
  HTTPS: {
    term: 'HTTPS',
    simple: 'HTTP normal pero protegido dentro de un túnel cifrado con TLS.',
  },
  Redis: {
    term: 'Redis (Caché en memoria)',
    simple: 'Almacén ultrarrápido en memoria RAM (clave–valor) usado para caché, sesiones con TTL y contadores atómicos.',
  },
  TTL: {
    term: 'TTL (Time-To-Live)',
    simple: 'Fecha de vencimiento de una copia en caché (ej. 60 segundos); al vencer, debe regenerarse desde la fuente.',
  },
  p95: {
    term: 'Percentil p95',
    simple: 'El tiempo máximo que esperó el 95% de los usuarios. Más honesto que el promedio porque no esconde peticiones lentas.',
  },
  p99: {
    term: 'Percentil p99',
    simple: 'Tiempo bajo el cual termina el 99% de las operaciones; permite ver qué sufren los usuarios peor atendidos.',
  },
  RTT: {
    term: 'RTT (Round-Trip Time)',
    simple: 'Tiempo total de ida y vuelta por la red; como enviar una carta y recibir su confirmación.',
  },
  QPS: {
    term: 'QPS (Queries Per Second)',
    simple: 'Solicitudes por segundo que llegan al sistema; como personas entrando a una tienda cada segundo.',
  },
  Throughput: {
    term: 'Throughput (Rendimiento)',
    simple: 'Trabajo completado por segundo (platos servidos por minuto); distinto de cuánto tarda un solo pedido (latencia).',
  },
  Saturación: {
    term: 'Saturación',
    simple: 'Trabajo que espera en cola porque el recurso ya no cabe más; como la fila frente a una caja ocupada.',
  },
  DAU: {
    term: 'DAU (Daily Active Users)',
    simple: 'Cantidad de usuarios únicos que abren y usan tu aplicación durante un día.',
  },
  Stateless: {
    term: 'Stateless (Sin estado)',
    simple: 'La instancia no guarda el único estado necesario del usuario en su RAM; cualquier servidor puede atender la siguiente petición.',
  },
  'Multi-AZ': {
    term: 'Multi-AZ (Múltiples Zonas)',
    simple: 'Repartir servidores y bases de datos entre zonas físicas aisladas de una misma región, como sucursales con luz independiente.',
  },
  'Object Storage': {
    term: 'Object Storage (S3 / R2)',
    simple: 'Guardar archivos grandes como objetos identificados por clave, separados de tus servidores API y de tu BD SQL.',
  },
  'URL prefirmada': {
    term: 'URL Prefirmada (Presigned URL)',
    simple: 'Llave temporal firmada para subir o leer un objeto directo en S3/R2 sin pasar los bytes por tu API (reutilizable hasta caducar).',
  },
  JWT: {
    term: 'JWT (JSON Web Token)',
    simple: 'Formato de token firmado digitalmente (la carta). Puede transportarse dentro de una cookie HttpOnly (el sobre) o en cabeceras.',
  },
  HttpOnly: {
    term: 'Cookie HttpOnly',
    simple: 'Bandera que impide leer la cookie desde JavaScript (mitiga robo directo por XSS); combínala siempre con Secure, SameSite y CSRF.',
  },
  OAuth: {
    term: 'OAuth + PKCE',
    simple: 'Delegación de autorización; PKCE protege el intercambio del código con un secreto temporal ligado al solicitante.',
  },
  OIDC: {
    term: 'OpenID Connect (OIDC)',
    simple: 'Capa de identidad encima de OAuth que comprueba quién es el usuario al iniciar sesión.',
  },
  Passkeys: {
    term: 'Passkeys (FIDO)',
    simple: 'Credenciales criptográficas ligadas al dominio del servicio: llaves que no funcionan en páginas falsas de phishing.',
  },
  mTLS: {
    term: 'mTLS (TLS Mutuo)',
    simple: 'Ambos extremos de la conexión (cliente y servidor internos) demuestran su identidad con certificados.',
  },
  WAF: {
    term: 'WAF (Web Application Firewall)',
    simple: 'Filtro de tráfico HTTP en el borde; es una capa extra de defensa, nunca reemplaza validar permisos ni consultas parametrizadas.',
  },
  Idempotencia: {
    term: 'Idempotencia',
    simple: 'Garantía de que repetir la misma operación 2 o 3 veces produce exactamente el mismo efecto de negocio (evita cobros dobles).',
  },
  GraphQL: {
    term: 'GraphQL',
    simple: 'Lenguaje de consulta para APIs donde el frontend pide exactamente los campos que necesita en un solo viaje.',
  },
  gRPC: {
    term: 'gRPC',
    simple: 'Protocolo rápido que envía datos en binario compacto (Protobuf) sobre HTTP/2, ideal entre microservicios.',
  },
  Protobuf: {
    term: 'Protocol Buffers (Protobuf)',
    simple: 'Formato binario mucho más pequeño y barato de procesar para la CPU que el texto JSON.',
  },
  SSE: {
    term: 'Server-Sent Events (SSE)',
    simple: 'Flujo HTTP de una sola vía donde el servidor empuja eventos en vivo al cliente (ideal para tokens de IA o notificaciones).',
  },
  WebSockets: {
    term: 'WebSockets',
    simple: 'Túnel persistente en ambos sentidos (full-duplex) como una llamada abierta para chats y edición colaborativa.',
  },
  QUIC: {
    term: 'QUIC (HTTP/3)',
    simple: 'Transporte sobre UDP con flujos independientes y continuidad al cambiar de Wi-Fi a 4G sin bloquear toda la conexión.',
  },
  Edge: {
    term: 'Edge Computing',
    simple: 'Ejecutar lógica cerca del usuario (sucursal de barrio); solo acelera si no necesitas viajar 5 veces a una BD en otro continente.',
  },
  Sharding: {
    term: 'Sharding (Particionado)',
    simple: 'Dividir una base de datos gigante entre varias máquinas repartiendo filas distintas por clave de partición.',
  },
  'Consistent Hashing': {
    term: 'Consistent Hashing',
    simple: 'Anillo hash que minimiza cuántas claves se mueven (~1/N) al añadir o quitar nodos; usa nodos virtuales para equilibrar.',
  },
  'Replication Lag': {
    term: 'Replication Lag',
    simple: 'Retraso temporal con el que una réplica recibe los cambios del líder; puede causar que un usuario vea un dato viejo.',
  },
  'Read-Your-Writes': {
    term: 'Read-Your-Writes',
    simple: 'Garantía de que un usuario siempre lee inmediatamente los cambios que acaba de confirmar (leyendo del líder o comprobando LSN).',
  },
  'over-fetching': {
    term: 'Over-fetching',
    simple: 'Descargar de la API muchos más campos de los que realmente vas a mostrar en pantalla.',
  },
  'under-fetching': {
    term: 'Under-fetching',
    simple: 'Que una sola llamada no traiga todos los datos necesarios y te obligue a hacer 2 o 3 viajes extra.',
  },
  CDN: {
    term: 'CDN (Content Delivery Network)',
    simple: 'Red de servidores repartidos por el mundo que guardan copias locales de imágenes, JS y videos para entregarlos en milisegundos.',
  },
  'Cache-Aside': {
    term: 'Patrón Cache-Aside',
    simple: 'La API busca primero en caché; si falta (miss), lee la base de datos y guarda una copia temporal en caché.',
  },
  'Write-Through': {
    term: 'Write-Through',
    simple: 'La escritura actualiza almacén y caché antes de responder; mayor consistencia a cambio de mayor latencia al escribir.',
  },
  'Write-Back': {
    term: 'Write-Back',
    simple: 'Acepta primero en caché rápida y persiste en BD después; arriesga pérdida o desorden de datos si la caché cae.',
  },
  'Cache Stampede': {
    term: 'Cache Stampede (Estampida)',
    simple: 'Avalancha de peticiones al origen cuando una clave popular expira a la vez; se mitiga con coalescing y jitter en TTL.',
  },
  LRU: {
    term: 'LRU / LFU (Evicción)',
    simple: 'Políticas de expulsión al llenarse la RAM: LRU borra lo menos reciente; LFU borra lo usado con menos frecuencia.',
  },
  'Cache-Busting': {
    term: 'Cache-Busting',
    simple: 'Cambiar el nombre con hash (app.3f9a.js) al desplegar para que navegadores y CDNs descarguen la nueva versión.',
  },
  'Health Check': {
    term: 'Health Check',
    simple: 'Pregunta periódica (ej. GET /health) del balanceador para sacar de rotación servidores colgados.',
  },
  'B-Tree': {
    term: 'Índice B-Tree',
    simple: 'Árbol ordenado que guía la búsqueda a la página de disco en ~3 saltos, como el índice alfabético por niveles de un libro.',
  },
  EXPLAIN: {
    term: 'EXPLAIN (ANALYZE, BUFFERS)',
    simple: 'Comando SQL que muestra la ruta real de ejecución, tiempos y páginas leídas para comprobar si tu índice funciona.',
  },
  ACID: {
    term: 'Transacciones ACID',
    simple: 'Atomicidad (todo o nada), Consistencia de reglas, Aislamiento entre transacciones y Durabilidad tras confirmar.',
  },
  MVCC: {
    term: 'MVCC (Control Multiversión)',
    simple: 'Permite que las lecturas vean una foto coherente de las filas sin bloquear las escrituras concurrentes (ej. PostgreSQL).',
  },
  'Índice Invertido': {
    term: 'Índice Invertido (FTS)',
    simple: 'Asocia cada palabra con los documentos donde aparece, como el índice alfabético al final de una enciclopedia.',
  },
  CAP: {
    term: 'Teorema CAP',
    simple: 'Durante una partición de red entre réplicas no puedes garantizar a la vez linealizabilidad (CP) y respuesta de todos los nodos vivos (AP).',
  },
  Outbox: {
    term: 'Transactional Outbox',
    simple: 'Guardar el cambio de negocio y el aviso de evento en la misma transacción SQL; un publicador lo envía luego a consumidores idempotentes.',
  },
  CDC: {
    term: 'CDC (Change Data Capture)',
    simple: 'Leer cambios confirmados directamente del registro interno de la base de datos, como revisar el libro de movimientos de caja.',
  },
  DLQ: {
    term: 'Dead-Letter Queue (DLQ)',
    simple: 'Bandeja de incidencias a donde pasan los mensajes que fallan tras N intentos para no bloquear la cola principal.',
  },
  'Backoff': {
    term: 'Backoff Exponencial + Jitter',
    simple: 'Esperar cada vez más (1s, 2s, 4s) más un azar aleatorio antes de reintentar, evitando olas sincronizadas de clientes.',
  },
  'Load Shedding': {
    term: 'Load Shedding',
    simple: 'Rechazar temprano tráfico de baja prioridad (ej. recomendaciones) cuando el sistema se satura para salvar el checkout.',
  },
  Backpressure: {
    term: 'Backpressure',
    simple: 'Hacer que el productor baje el ritmo cuando el consumidor no alcanza, como frenar la cinta antes de desbordar cajas.',
  },
  'Rate Limiter': {
    term: 'Rate Limiter',
    simple: 'Filtro que limita peticiones por usuario/IP/tokens para frenar bots y abusos (devuelve HTTP 429 + Retry-After).',
  },
  'Token Bucket': {
    term: 'Algoritmo Token Bucket',
    simple: 'Balde de fichas que se recarga a ritmo constante; permite ráfagas cortas y rechaza excesos cuando se vacía.',
  },
  'Circuit Breaker': {
    term: 'Circuit Breaker',
    simple: 'Fusible de software que corta temporalmente llamadas a una dependencia rota para evitar caídas en cascada.',
  },
  OpenTelemetry: {
    term: 'OpenTelemetry (OTel)',
    simple: 'Estándar abierto para emitir y recolectar métricas, trazas (spans) y logs estructurados sin atarte a un proveedor.',
  },
  SLO: {
    term: 'SLI / SLO / Error Budget',
    simple: 'SLI es lo que mides, SLO es tu meta (ej. 99.9%) y Error Budget es el margen de fallos permitido antes de priorizar estabilidad.',
  },
  RBAC: {
    term: 'RBAC / ABAC',
    simple: 'Autorizar por rol (RBAC) o por atributos de usuario, recurso y contexto (ABAC), SIEMPRE validado en servidor.',
  },
  Argon2: {
    term: 'Argon2id (OWASP 2026)',
    simple: 'Algoritmo preferido por OWASP para contraseñas (mín. 19 MiB, t=2, p=1) con salt única; bcrypt queda solo para sistemas heredados.',
  },
  RAG: {
    term: 'RAG (Retrieval-Augmented Generation)',
    simple: 'Recuperar documentos autorizados relevantes antes de llamar al LLM, como rendir un examen con carpeta abierta.',
  },
  Embeddings: {
    term: 'Embeddings (Vectores)',
    simple: 'Coordenadas numéricas que representan similitud de significado; combínalos con búsqueda por palabras clave (híbrida) y reranking.',
  },
  TTFT: {
    term: 'TTFT / TPOT',
    simple: 'Time To First Token (espera hasta la primera palabra del LLM) y Time Per Output Token (ritmo al escribir el resto).',
  },
  Guardrails: {
    term: 'Guardrails (Controles IA)',
    simple: 'Barandas de permisos, validación y defensa contra inyección de prompts; reducen el riesgo, pero no sustituyen pruebas.',
  },
  FinOps: {
    term: 'FinOps (Economía Cloud)',
    simple: 'Diseñar mirando la factura real: costo por 1,000 operaciones útiles, egress, tokens y retención de telemetría.',
  },
  Fanout: {
    term: 'Fanout (Distribución)',
    simple: 'Repartir una publicación o mensaje a muchos destinatarios (on-write, on-read o híbrido para celebridades).',
  },
  Invariante: {
    term: 'Invariante de negocio',
    simple: 'Regla que NUNCA debe romperse bajo ningún fallo ni concurrencia (ej. nunca vender dos veces el mismo asiento).',
  },
  HLD: {
    term: 'HLD (High-Level Design)',
    simple: 'Diseño de alto nivel: el plano de la ciudad con servicios, bases de datos, cachés, colas y flujos.',
  },
  LLD: {
    term: 'LLD (Low-Level Design)',
    simple: 'Diseño de bajo nivel: los planos internos de cada edificio (tablas SQL, índices, contratos API, estados y locks).',
  },
  Base62: {
    term: 'Codificación Base62',
    simple: 'Representa números usando 0-9, a-z y A-Z para crear códigos cortos y legibles en URLs (como aB9x2K).',
  },
  Liveness: {
    term: 'Liveness (Vivacidad)',
    simple: 'Garantía de que "algo bueno eventualmente ocurrirá": el sistema progresa y termina respondiendo en vez de quedar colgado para siempre.',
  },
  'Deadlock freedom': {
    term: 'Deadlock freedom (Libre de interbloqueo)',
    simple: 'Garantía de que dos transacciones nunca se bloquearán mutuamente esperando un recurso que retiene la otra.',
  },
  Linearizability: {
    term: 'Linearizability (Linealizabilidad)',
    simple: 'Consistencia más fuerte en un objeto: apenas termina una escritura, todos los lectores ven ese nuevo valor como si existiera una sola copia.',
  },
  'Graceful degradation': {
    term: 'Graceful degradation (Degradación elegante)',
    simple: 'Seguir atendiendo las funciones críticas (como pagos) en modo reducido cuando falla una dependencia secundaria (como recomendaciones).',
  },
  'Vacuously true': {
    term: 'Vacuously true (Vacuamente verdadero)',
    simple: 'Un test o bucle "para todo X, cumple P(X)" que pasa en verde solo porque la lista estaba vacía. Siempre valida length > 0 antes de iterar.',
  },
  REST: {
    term: 'REST (Representational State Transfer)',
    simple: 'Estilo de diseño de APIs web que usa rutas de recursos y verbos HTTP estándar (GET, POST, PUT, DELETE).',
  },
  CRUD: {
    term: 'CRUD (Create, Read, Update, Delete)',
    simple: 'Las cuatro operaciones básicas sobre datos: crear, leer, actualizar y borrar.',
  },
  FTS: {
    term: 'FTS (Full-Text Search)',
    simple: 'Búsqueda de texto completo por palabras y raíces dentro de documentos, más rápida y flexible que LIKE.',
  },
  ACL: {
    term: 'ACL (Access Control List)',
    simple: 'Lista de control de acceso que define qué usuarios o empresas tienen permiso para leer o modificar un recurso.',
  },
  AZ: {
    term: 'AZ (Availability Zone)',
    simple: 'Zona de Disponibilidad: uno o más centros de datos físicos con energía y red aisladas dentro de una región cloud.',
  },
  NVMe: {
    term: 'NVMe (Non-Volatile Memory Express)',
    simple: 'Protocolo moderno para discos SSD conectados directamente por PCIe, con latencias de microsegundos.',
  },
  'KV Cache': {
    term: 'KV Cache (Key-Value Cache en LLM)',
    simple: 'Memoria en GPU que guarda cálculos intermedios de tokens ya leídos para no recalcular todo el prompt en cada palabra nueva.',
  },
  Reranking: {
    term: 'Reranking (Reordenamiento)',
    simple: 'Segundo filtro con un modelo más preciso que reordena los resultados candidatos de búsqueda para dejar los más relevantes arriba.',
  },
  OWASP: {
    term: 'OWASP',
    simple: 'Fundación internacional abierta que publica guías y estándares de referencia sobre seguridad en aplicaciones web.',
  },
  'exactly-once': {
    term: 'Exactly-once (Entrega exacta)',
    simple: 'Garantía interna de ciertos brokers de mensajería; al tocar sistemas externos (pagos, correos) siempre exige idempotencia.',
  },
  SLA: {
    term: 'SLA (Service Level Agreement)',
    simple: 'Contrato comercial con el cliente que define compensaciones si la disponibilidad cae bajo un umbral acordado.',
  },
  'Error Budget': {
    term: 'Error Budget (Presupuesto de Errores)',
    simple: 'Margen de fallos aceptable según tu SLO (ej. 0.1% al mes); si se agota, se frena sacar features y se prioriza estabilidad.',
  },
  egress: {
    term: 'Egress (Tráfico de salida)',
    simple: 'Datos que salen de tu nube hacia internet o hacia otra región; suele ser uno de los costos ocultos más altos en Cloud.',
  },
  prefill: {
    term: 'Prefill (Fase de lectura del prompt)',
    simple: 'Primera etapa de inferencia de un LLM donde procesa todo tu prompt de entrada antes de emitir el primer token.',
  },
}

export const GLOSSARY_KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length)
