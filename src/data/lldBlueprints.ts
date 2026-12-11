export interface EvolutionStage {
  stage: 'Día 1 (MVP)' | 'Crecimiento' | 'Alta Escala'
  budget: string
  setup: string
  trigger: string
}

export interface LldBlueprint {
  lessonId: string
  title: string
  sql: string
  apiContract: string
  invariants: string[]
  evolution: EvolutionStage[]
}

export const LLD_BLUEPRINTS: Record<string, LldBlueprint> = {
  'diseno-acortador-urls': {
    lessonId: 'diseno-acortador-urls',
    title: 'LLD · Acortador de URLs (PostgreSQL + Base62 + Caché)',
    sql: `CREATE TABLE short_urls (
  code         VARCHAR(10) PRIMARY KEY, -- Base62 de ID Snowflake / secuencia
  long_url     TEXT NOT NULL,
  owner_id     UUID,
  expires_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Búsqueda opcional para evitar duplicados por propietario
CREATE INDEX idx_short_urls_owner_created
  ON short_urls (owner_id, created_at DESC);

-- Limpieza eficiente de enlaces caducados
CREATE INDEX idx_short_urls_expires
  ON short_urls (expires_at)
  WHERE expires_at IS NOT NULL;`,
    apiContract: `POST /v1/urls
Idempotency-Key: 9b2f7c10-4a1e-4b02-9a11-7e55d0c812aa
{ "longUrl": "https://docs.example.com/guia", "ttlDays": 90 }
-> 201 Created { "code": "a9K2xQ", "shortUrl": "https://s.ly/a9K2xQ" }

GET /{code}
-> 302 Found  (Location: https://docs.example.com/guia, Cache-Control: private, max-age=60)
-> 301 Moved Permanently (si no necesitas analítica por clic)
-> 404 Not Found | 410 Gone (si expiró)`,
    invariants: [
      'Unicidad garantizada por PRIMARY KEY(code); jamás depender solo de check-then-insert en memoria.',
      'Ruta de lectura (GET /{code}) protegida con Redis Cache-Aside + Bloom Filter ante códigos inexistentes (evita Cache Penetration).',
      '302 permite contar clics reales en servidor; 301 descarga tráfico al navegador pero ciega métricas.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$25/mes · 1 dev',
        setup: '1 API + PostgreSQL con secuencia BIGSERIAL codificada en Base62.',
        trigger: 'Aguanta fácilmente hasta ~500 req/s de lectura sin Redis ni CDN.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$140/mes · 2–4 devs',
        setup: 'Añade Redis Cache-Aside delante de GET /{code} + métricas asíncronas.',
        trigger: 'Cuando el CPU de PostgreSQL supere 60% por enlaces virales repetidos.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$750+/mes · Equipo SRE',
        setup: 'Edge/CDN multi-región, Bloom Filter anti-404 y particionado por rango de ID.',
        trigger: 'Cuando necesites < 30 ms globales o superar 50k redirecciones/s.',
      },
    ],
  },
  'caso-chat-tiempo-real': {
    lessonId: 'caso-chat-tiempo-real',
    title: 'LLD · Chat en Tiempo Real (WebSockets + Orden + Entrega)',
    sql: `CREATE TABLE messages (
  channel_id    UUID NOT NULL,
  message_id    BIGINT NOT NULL, -- Snowflake / ULID ordenable en el tiempo
  sender_id     UUID NOT NULL,
  client_msg_id UUID NOT NULL,   -- Clave de idempotencia del cliente
  body          TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, message_id)
);

-- Evita mensajes duplicados cuando el móvil reintenta tras microcorte
CREATE UNIQUE INDEX uq_messages_client_dedup
  ON messages (channel_id, sender_id, client_msg_id);`,
    apiContract: `// Frame WebSocket (Cliente -> Gateway)
{ "type": "msg.send", "channelId": "ch_91", "clientMsgId": "uuid-v7", "body": "Hola" }

// ACK persistido (Gateway -> Emisor)
{ "type": "msg.ack", "clientMsgId": "uuid-v7", "messageId": "728391048192", "status": "stored" }

// Sincronización tras reconexión (HTTP)
GET /v1/channels/{id}/messages?after=728391048192&limit=50`,
    invariants: [
      'Deduplicación estricta por (channel_id, sender_id, client_msg_id) ante reintentos de red móvil.',
      'Orden determinístico por message_id (Snowflake/ULID) asignado en servidor, nunca por reloj del cliente.',
      'Estado de presencia en Redis con TTL corto (ej. 30 s + heartbeat cada 10 s), nunca en PostgreSQL.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$35/mes · 1–2 devs',
        setup: '1 servidor Node/Go con WebSockets + PostgreSQL para historial.',
        trigger: 'Soporta miles de usuarios concurrentes en un solo nodo sin Kafka ni Pub/Sub.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$200/mes · 3–5 devs',
        setup: 'Múltiples Gateways WebSocket coordinados con Redis Pub/Sub + presencia con TTL.',
        trigger: 'Al necesitar más de 1 instancia API (despliegues sin cortes o > 20k sockets).',
      },
      {
        stage: 'Alta Escala',
        budget: '~$950+/mes · SRE',
        setup: 'Particionado de canales en Kafka/NATS, almacenamiento wide-column y fan-out dedicado.',
        trigger: 'Millones de conexiones simultáneas o salas masivas (> 50k miembros).',
      },
    ],
  },
  'caso-reservas-asiento': {
    lessonId: 'caso-reservas-asiento',
    title: 'LLD · Reservas sin Doble Venta (UPDATE Atómico + TTL)',
    sql: `CREATE TABLE seats (
  event_id     UUID NOT NULL,
  seat_code    VARCHAR(12) NOT NULL,
  state        VARCHAR(16) NOT NULL CHECK (state IN ('AVAILABLE','HELD','SOLD')),
  hold_owner   UUID,
  hold_until   TIMESTAMPTZ,
  version      INT NOT NULL DEFAULT 1,
  PRIMARY KEY (event_id, seat_code)
);

-- Retención atómica sin condiciones de carrera (1 ganador, 99 HTTP 409)
UPDATE seats
   SET state = 'HELD', hold_owner = $1, hold_until = now() + interval '10 minutes', version = version + 1
 WHERE event_id = $2 AND seat_code = $3
   AND (state = 'AVAILABLE' OR (state = 'HELD' AND hold_until < now()))
RETURNING seat_code, hold_until, version;`,
    apiContract: `POST /v1/events/{eventId}/seats/{seatCode}/hold
Idempotency-Key: req-hold-001
-> 200 OK      { "state": "HELD", "holdUntil": "2026-12-10T23:15:00Z", "version": 2 }
-> 409 Conflict { "error": "SEAT_ALREADY_HELD" }

POST /v1/events/{eventId}/seats/{seatCode}/confirm
{ "paymentId": "pay_881", "expectedVersion": 2 }
-> 200 OK { "state": "SOLD" } | 409 Conflict (hold expirado)`,
    invariants: [
      'Máquina de estados estricta: AVAILABLE -> HELD (con hold_until) -> SOLD; expiración devuelve a AVAILABLE.',
      'Invariante de seguridad: para un (event_id, seat_code) dado, como máximo 1 transacción puede pasar a HELD o SOLD.',
      'Nunca usar SELECT + pausa + UPDATE sin bloqueo optimista/atómico (produce sobreventa bajo concurrencia).',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$40/mes · 1–2 devs',
        setup: '1 API + PostgreSQL con UPDATE atómico condicional y cron para liberar holds.',
        trigger: 'Garantiza 0 sobreventas desde el primer día sin locks distribuidos.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$220/mes · 3–5 devs',
        setup: 'Caché del mapa de disponibilidad en Redis + cola de espera virtual (Waiting Room).',
        trigger: 'Cuando un lanzamiento popular genera picos 50× de lectura del mapa de asientos.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$900+/mes · SRE',
        setup: 'Particionado por event_id, Outbox para pagos/entradas y Multi-AZ con failover automático.',
        trigger: 'Estadios masivos con cientos de miles de compradores en el mismo segundo.',
      },
    ],
  },
  'caso-news-feed-timeline': {
    lessonId: 'caso-news-feed-timeline',
    title: 'LLD · News Feed Híbrido (Fan-out Push + Pull Celebrities)',
    sql: `CREATE TABLE posts (
  post_id     BIGINT PRIMARY KEY, -- Snowflake ordenable
  author_id   UUID NOT NULL,
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_posts_author_id_desc
  ON posts (author_id, post_id DESC);

CREATE TABLE follows (
  follower_id UUID NOT NULL,
  followee_id UUID NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id)
);
CREATE INDEX idx_follows_followee ON follows (followee_id);`,
    apiContract: `GET /v1/feed?cursor=728391048192&limit=20
-> 200 OK {
  "items": [{ "postId": "728391048100", "authorId": "u_42", "text": "..." }],
  "nextCursor": "728391047950"
}
// Redis Timeline por usuario normal: ZADD feed:{userId} <postId> <postId>
// Celebridades (>100k seguidores): merge en lectura (Fan-out-on-Read)`,
    invariants: [
      'Paginación siempre por cursor (post_id < cursor), jamás OFFSET alto que degrada a O(N).',
      'Umbral híbrido: push asíncrono vía cola para cuentas normales; pull en lectura para celebridades (evita hotkey y tormenta de escrituras).',
      'Recorte automático en Redis (ZREMRANGEBYRANK) para acotar memoria por timeline activo.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$35/mes · 1–2 devs',
        setup: 'Consulta SQL directa con índice (author_id, post_id DESC) y paginación por cursor.',
        trigger: 'Cero fan-out ni Redis: simple, consistente y sobrado hasta ~5k usuarios activos.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$240/mes · 4–6 devs',
        setup: 'Pre-cálculo de timelines en Redis (Fan-out-on-Write vía cola) para usuarios activos.',
        trigger: 'Cuando el JOIN de follows + posts supere 150 ms en p95.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$1,100+/mes · SRE',
        setup: 'Modelo híbrido Push + Pull para celebridades, ranking ML desacoplado y caché multi-región.',
        trigger: 'Cuentas con > 100k seguidores o millones de lecturas por minuto.',
      },
    ],
  },
  'caso-asistente-rag-produccion': {
    lessonId: 'caso-asistente-rag-produccion',
    title: 'LLD · Asistente RAG Multi-Tenant (ACL + pgvector + FinOps)',
    sql: `CREATE TABLE doc_chunks (
  chunk_id     UUID PRIMARY KEY,
  tenant_id    UUID NOT NULL,
  allowed_role VARCHAR(32) NOT NULL,
  doc_version  INT NOT NULL,
  content      TEXT NOT NULL,
  embedding    vector(1536) NOT NULL
);

-- Filtro ACL obligatorio ANTES de pasar contexto al LLM
CREATE INDEX idx_chunks_tenant_role ON doc_chunks (tenant_id, allowed_role);
CREATE INDEX idx_chunks_hnsw ON doc_chunks USING hnsw (embedding vector_cosine_ops);`,
    apiContract: `POST /v1/rag/query
Authorization: Bearer <OIDC_JWT_with_tenant_and_roles>
{ "question": "¿Cuál es la política de reembolsos?", "maxTokens": 600 }
-> 200 OK { "answer": "...", "citations": ["doc_14#p3"], "cached": true, "costUsd": 0.0004 }
-> 429 Too Many Requests { "error": "TENANT_TOKEN_BUDGET_EXCEEDED" }`,
    invariants: [
      'Aislamiento multi-tenant estricto: WHERE tenant_id = $jwt_tenant AND allowed_role = ANY($jwt_roles) antes del ranking vectorial.',
      'Clave de caché semántica/exacta incluye (tenant_id, roles_hash, index_version, prompt_hash) para 0 filtraciones entre empresas.',
      'Presupuesto de tokens por tenant y circuit breaker con degradación a búsqueda léxica (BM25) si el LLM falla.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$55/mes + tokens · 1–2 devs',
        setup: 'PostgreSQL + pgvector en la misma BD, filtro ACL por tenant_id y límite mensual de tokens.',
        trigger: 'Evita pagar una base vectorial dedicada aparte hasta pasar millones de chunks.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$280/mes + tokens · 3–6 devs',
        setup: 'Búsqueda híbrida (BM25 + vector), caché aislada por tenant en Redis y trazas OTel de costo.',
        trigger: 'Cuando la factura de LLM crezca o necesites bajar latencia en preguntas repetidas.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$1,200+/mes · SRE + ML',
        setup: 'Pipeline de indexación asíncrona, enrutamiento multi-modelo (rápido/caro) y evals continuos.',
        trigger: 'Cientos de organizaciones concurrentes con SLAs estrictos y compliance.',
      },
    ],
  },
  'caso-notificaciones': {
    lessonId: 'caso-notificaciones',
    title: 'LLD · Sistema de Notificaciones (Outbox + Prioridad + DLQ)',
    sql: `CREATE TABLE notifications (
  notification_id UUID PRIMARY KEY,
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  user_id         UUID NOT NULL,
  channel         VARCHAR(16) NOT NULL CHECK (channel IN ('PUSH','EMAIL','SMS')),
  priority        VARCHAR(12) NOT NULL CHECK (priority IN ('CRITICAL','NORMAL','MARKETING')),
  status          VARCHAR(16) NOT NULL CHECK (status IN ('PENDING','SENT','FAILED','DLQ')),
  attempts        INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notif_user_created ON notifications (user_id, created_at DESC);`,
    apiContract: `POST /v1/notifications
Idempotency-Key: order-991-shipped-push
{ "userId": "u_8", "channel": "PUSH", "priority": "NORMAL", "template": "order_shipped" }
-> 202 Accepted { "notificationId": "ntf_104", "status": "PENDING" }
-> 429 Too Many Requests (límite por usuario/canal excedido)`,
    invariants: [
      'Aislamiento por colas/bulkheads según prioridad: una campaña de MARKETING jamás bloquea un código OTP CRITICAL.',
      'Idempotency-Key UNIQUE evita enviar el mismo SMS/email dos veces en reintentos de workers.',
      'Reintentos con backoff exponencial + jitter; tras N fallos el evento pasa a Dead-Letter Queue (DLQ) con alerta.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$25/mes · 1 dev',
        setup: 'Tabla Outbox en PostgreSQL + 1 worker que llama a Resend/FCM/Twilio con Idempotency-Key.',
        trigger: 'Sin Kafka ni microservicios extra: fiable y suficiente para miles de envíos diarios.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$180/mes · 3–5 devs',
        setup: 'Colas separadas por prioridad (CRITICAL vs MARKETING) + DLQ y rate limit por usuario.',
        trigger: 'Cuando una campaña masiva retrase los códigos de inicio de sesión (OTP).',
      },
      {
        stage: 'Alta Escala',
        budget: '~$850+/mes · SRE',
        setup: 'Multi-proveedor con failover automático (SMS/Push) y preferencias distribuidas globales.',
        trigger: 'Millones de notificaciones por hora o caídas frecuentes de un proveedor externo.',
      },
    ],
  },
  'caso-pagos-ledger': {
    lessonId: 'caso-pagos-ledger',
    title: 'LLD · Pagos con Ledger de Doble Partida (Inmutable + Outbox)',
    sql: `CREATE TABLE ledger_entries (
  entry_id        UUID PRIMARY KEY,
  tx_id           UUID NOT NULL,
  account_id      UUID NOT NULL,
  direction       VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount_cents    BIGINT NOT NULL CHECK (amount_cents > 0), -- Jamás FLOAT/DOUBLE
  currency        CHAR(3) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payment_intents (
  intent_id       UUID PRIMARY KEY,
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  status          VARCHAR(20) NOT NULL CHECK (status IN ('CREATED','AUTHORIZED','CAPTURED','FAILED')),
  amount_cents    BIGINT NOT NULL CHECK (amount_cents > 0)
);`,
    apiContract: `POST /v1/payments
Idempotency-Key: checkout-cart-7741-attempt-1
{ "fromAccount": "acc_user", "toAccount": "acc_merchant", "amountCents": 4990, "currency": "USD" }
-> 201 Created { "intentId": "pi_901", "status": "CAPTURED" }
-> 200 OK      (mismo resultado cacheado si el cliente reintenta con la misma Idempotency-Key)`,
    invariants: [
      'Conservación contable: para todo tx_id, SUM(DEBIT) === SUM(CREDIT) dentro de la misma transacción ACID.',
      'Ledger append-only (solo INSERT): las devoluciones crean un asiento compensatorio nuevo, jamás UPDATE/DELETE.',
      'Dinero almacenado siempre en enteros (amount_cents BIGINT), nunca coma flotante.',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$50/mes · 1–2 devs',
        setup: 'Stripe/pasarela externa + tabla ledger_entries append-only e Idempotency-Key en PostgreSQL.',
        trigger: 'El rigor contable (centavos + doble partida + idempotencia) SÍ va desde el Día 1.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$280/mes · 4–6 devs',
        setup: 'Patrón Outbox para webhooks, conciliación nocturna automática y réplica para reportes.',
        trigger: 'Cuando los reportes financieros compitan con el checkout en vivo.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$1,200+/mes · FinTech SRE',
        setup: 'Multi-AZ síncrono, particionado por cuenta/fecha, failover de pasarelas y auditoría estricta.',
        trigger: 'Alto volumen transaccional con requisitos regulatorios PCI/bancarios.',
      },
    ],
  },
  'caso-busqueda-proximidad': {
    lessonId: 'caso-busqueda-proximidad',
    title: 'LLD · Búsqueda por Proximidad (PostGIS / Geohash + Redis GEO)',
    sql: `CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE places (
  place_id    UUID PRIMARY KEY,
  name        TEXT NOT NULL,
  category    VARCHAR(40) NOT NULL,
  geohash6    CHAR(6) NOT NULL,
  location    GEOGRAPHY(Point, 4326) NOT NULL
);

CREATE INDEX idx_places_location_gist ON places USING GIST (location);
CREATE INDEX idx_places_geohash6 ON places (geohash6, category);

-- Consulta exacta en radio de 2 km ordenada por distancia real
SELECT place_id, name, ST_Distance(location, ST_MakePoint($1, $2)::geography) AS meters
  FROM places
 WHERE ST_DWithin(location, ST_MakePoint($1, $2)::geography, 2000)
 ORDER BY meters ASC LIMIT 20;`,
    apiContract: `GET /v1/places/nearby?lat=-12.0464&lng=-77.0428&radiusMeters=2000&category=cafe
-> 200 OK {
  "results": [{ "placeId": "p_19", "name": "Café Central", "distanceMeters": 340 }]
}
// Para conductores en movimiento (alta escritura): Redis GEOADD / GEOSEARCH`,
    invariants: [
      'Al usar Geohash, consultar siempre la celda central + sus 8 vecinas para evitar el efecto frontera.',
      'Separar datos estáticos (locales en PostGIS con índice GIST + caché) de posiciones efímeras (conductores en Redis GEO con TTL).',
      'Siempre aplicar filtro de caja/radio (ST_DWithin) antes de calcular distancias exactas para mantener O(log N).',
    ],
    evolution: [
      {
        stage: 'Día 1 (MVP)',
        budget: '~$35/mes · 1–2 devs',
        setup: 'PostgreSQL + extensión PostGIS con índice GIST sobre geography(Point, 4326).',
        trigger: 'Resuelve millones de locales estáticos en milisegundos sin Redis ni sharding.',
      },
      {
        stage: 'Crecimiento',
        budget: '~$210/mes · 3–5 devs',
        setup: 'Caché por celda Geohash en Redis + Redis GEO para ubicaciones móviles en tiempo real.',
        trigger: 'Cuando las escrituras GPS cada 5 segundos saturen discos de PostgreSQL.',
      },
      {
        stage: 'Alta Escala',
        budget: '~$950+/mes · SRE',
        setup: 'Sharding geográfico por región/ciudad, índice H3/S2 y réplicas locales por país.',
        trigger: 'Flotas globales con cientos de miles de actualizaciones de coordenadas por segundo.',
      },
    ],
  },
}
