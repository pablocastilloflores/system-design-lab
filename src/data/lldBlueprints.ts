export interface LldBlueprint {
  lessonId: string
  title: string
  sql: string
  apiContract: string
  invariants: string[]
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
  },
}
