# Laboratorio Local Reproducible ($0) — System Design Lab

Este kit acompaña a la plataforma web **System Design Lab** para cumplir la regla de **dos capas separadas** de la Sección 6.3 del currículo 2025–2026:

1. **Capa 1 (en tu navegador):** Simulación conceptual determinista en 3D (*What-If*, *Práctica* y *Sandbox*). Los números son supuestos didácticos para entender causalidad.
2. **Capa 2 (aquí en `lab-local/`):** Experimentos reales ejecutables en tu propia computadora a costo **$0**, sin tarjetas de crédito ni cuentas cloud.

---

## Requisitos mínimos
- **Node.js 20+** (para ejecutar los 3 scripts `.mjs` con cero dependencias externas).
- **Docker Desktop / Podman** (opcional, solo si deseas levantar PostgreSQL 18, Redis 7 y OpenTelemetry Collector reales).

---

## Experimentos listos para correr (sin instalar paquetes)

### 1. Carrera de concurrencia: 100 compradores contra 1 asiento
Compara el error típico (`SELECT` → pausa → `UPDATE`) que provoca doble venta frente a la operación atómica condicional (`UPDATE ... WHERE state = 'AVAILABLE' RETURNING`).

```bash
node lab-local/scripts/race-seat-test.mjs
```

Con PostgreSQL 18 real corriendo en Docker:
```bash
node lab-local/scripts/race-seat-test.mjs --mode=postgres
```

### 2. Benchmark reproducible HTTP (Protocolo Sección 3.2)
Mide carga ofrecida vs. completada, tasa de errores y latencias `p50`, `p95`, `p99` guardando la ficha de hardware y fecha junto al resultado:

```bash
# Auto-prueba contra servidor local efímero:
node lab-local/scripts/load-bench.mjs --self-test

# O contra tu propia API o servidor Vite local:
node lab-local/scripts/load-bench.mjs --url=http://localhost:5173/ --requests=200 --concurrency=20
```

### 3. Adaptador RAG + Caché aislada + Presupuesto por tokens ($0)
Demuestra aislamiento por organización/permisos antes de construir el contexto del LLM, clave de caché versionada y rechazo `429` por presupuesto de tokens sin pagar API keys:

```bash
node lab-local/scripts/mock-rag-adapter.mjs
```

---

## Stack completo con Docker ($0): PostgreSQL 18 + Redis + OpenTelemetry

```bash
# 1. Levantar servicios reales en local
docker compose -f lab-local/docker-compose.yml up -d

# 2. Correr experimento de EXPLAIN (ANALYZE, BUFFERS), índice compuesto y PG 18 Skip Scan
docker exec -i sdlab-postgres psql -U sdlab -d sdlab < lab-local/sql/01-indices-explain.sql

# 3. Probar 100 compradores concurrentes contra PostgreSQL 18 real
node lab-local/scripts/race-seat-test.mjs --mode=postgres

# 4. Apagar y limpiar cuando termines
docker compose -f lab-local/docker-compose.yml down -v
```
