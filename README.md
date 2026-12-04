# System Design Lab

Plataforma web interactiva, gratuita y Open Source en español para aprender **Diseño de Sistemas** de forma visual, práctica y verificable.

## Desarrollo local

```bash
npm install
npm run dev
```

## Verificación automática

```bash
npm run verify
```

Ejecuta contratos estáticos de `index.html`, `oxlint`, `tsc -b`, suite de `vitest` (motor matemático, anti-colisión AABB, resolubilidad de misiones/retos e integridad), build de producción y presupuesto de chunks (`<= 500 kB`).

## Laboratorio local reproducible ($0)

Para correr los experimentos reales de Capa 2 (PostgreSQL 18, Redis, OpenTelemetry y scripts Node sin dependencias), consulta [lab-local/README.md](lab-local/README.md).
