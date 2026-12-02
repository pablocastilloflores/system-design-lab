-- =============================================================================
-- Experimento 01: EXPLAIN (ANALYZE, BUFFERS), Índice Compuesto y PG 18 Skip Scan
-- Basado en la Sección 3.2 y Escenario 8 del currículo System Design 2025–2026
-- =============================================================================
-- Ejecutar dentro del contenedor:
--   docker exec -i sdlab-postgres psql -U sdlab -d sdlab < lab-local/sql/01-indices-explain.sql

\timing on

DROP TABLE IF EXISTS orders_lab;
DROP TABLE IF EXISTS seats_lab;

CREATE TABLE orders_lab (
  id BIGSERIAL PRIMARY KEY,
  tenant_id INT NOT NULL,
  status TEXT NOT NULL,
  amount_cents INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. Cargar 200,000 filas sintéticas (20 organizaciones, 4 estados)
INSERT INTO orders_lab (tenant_id, status, amount_cents, created_at)
SELECT
  (g % 20) + 1 AS tenant_id,
  CASE
    WHEN g % 100 = 0 THEN 'PENDING_REVIEW'
    WHEN g % 10 = 0 THEN 'FAILED'
    WHEN g % 3 = 0 THEN 'SHIPPED'
    ELSE 'PAID'
  END AS status,
  (1000 + (g % 9000)) AS amount_cents,
  NOW() - ((g % 180) || ' days')::INTERVAL
FROM generate_series(1, 200000) AS g;

ANALYZE orders_lab;

-- 2. ANTES DEL ÍNDICE: consulta selectiva (recorre toda la tabla = Seq Scan)
\echo '=== [A] SIN INDICE: consulta selectiva (observa Seq Scan y Shared Buffers) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, amount_cents, created_at
FROM orders_lab
WHERE tenant_id = 7 AND status = 'PENDING_REVIEW'
ORDER BY created_at DESC
LIMIT 25;

-- 3. CREAR ÍNDICE COMPUESTO (igualdad primero: tenant_id, status; rango/orden al final: created_at)
CREATE INDEX idx_orders_tenant_status_created
  ON orders_lab (tenant_id, status, created_at DESC);

ANALYZE orders_lab;

-- 4. DESPUÉS DEL ÍNDICE: misma consulta exacta (observa Index Scan y menos buffers)
\echo '=== [B] CON INDICE COMPUESTO: misma consulta (compara buffers y ms) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, amount_cents, created_at
FROM orders_lab
WHERE tenant_id = 7 AND status = 'PENDING_REVIEW'
ORDER BY created_at DESC
LIMIT 25;

-- 5. CONSULTA POCO SELECTIVA (>50% de la tabla): comprueba por qué el planner
--    puede preferir Seq Scan incluso existiendo el índice.
\echo '=== [C] CONSULTA POCO SELECTIVA (status = PAID): el indice no siempre gana ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*)
FROM orders_lab
WHERE status = 'PAID';

-- 6. POSTGRESQL 18 B-TREE SKIP SCAN:
--    Filtrando solo por la segunda columna (status = 'PENDING_REVIEW', muy selectiva)
--    cuando la columna líder (tenant_id) tiene baja cardinalidad (20 valores).
\echo '=== [D] POSTGRESQL 18 SKIP SCAN sobre (tenant_id, status, created_at) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, tenant_id, amount_cents
FROM orders_lab
WHERE status = 'PENDING_REVIEW'
LIMIT 20;

-- 7. Tabla para el experimento de Reservas: 2 compradores, 1 asiento (Invariante atómico)
CREATE TABLE seats_lab (
  event_id INT NOT NULL,
  seat_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('AVAILABLE', 'HELD', 'SOLD')),
  hold_id TEXT,
  owner_id TEXT,
  held_until TIMESTAMPTZ,
  PRIMARY KEY (event_id, seat_id)
);

INSERT INTO seats_lab (event_id, seat_id, state)
VALUES (101, 'A-12', 'AVAILABLE')
ON CONFLICT (event_id, seat_id) DO UPDATE
  SET state = 'AVAILABLE', hold_id = NULL, owner_id = NULL, held_until = NULL;

\echo '=== Tabla seats_lab lista para lab-local/scripts/race-seat-test.mjs ==='
