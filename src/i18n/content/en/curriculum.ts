import type { CurriculumTranslation } from '../../contentTypes'

/** Niveles y módulos del curso en inglés (por id; lo que falte se ve en español). */
export const EN_CURRICULUM: CurriculumTranslation = {
  levels: {
    1: {
      badge: 'Level 1 · Basics',
      title: 'Fundamentals and Communication',
      subtitle:
        'Understand, in plain terms, how a request travels from any client (web, mobile app, CLI or another service) to the database, and how services talk to each other.',
      recommendedNote: 'Ideal starting point for 4th-semester students',
    },
    2: {
      badge: 'Level 2 · Scale and Data',
      title: 'Scaling and Storage',
      subtitle:
        'Learn to serve thousands of users with load balancers, caching, CDNs, SQL/NoSQL indexes, replication, sharding and consensus.',
      recommendedNote: 'Prioritize Load Balancing, Caching and SQL/NoSQL',
    },
    3: {
      badge: 'Level 3 · Production',
      title: 'Reliability, Architecture, Security and CI/CD',
      subtitle:
        'Protect your system against traffic spikes, cascading failures, region outages, authentication attacks and risky deployments, and coordinate several services without losing data.',
      recommendedNote: 'Focus on Security and CI/CD first',
    },
    4: {
      badge: 'Level 4 · Complete Systems',
      title: 'HLD, LLD and 8 Real Cases',
      subtitle:
        'Put every piece together and design from scratch: URL Shortener, Real-time Chat, Seat Booking (2 buyers, 1 seat), News Feed, RAG Assistant, Notifications, Payments with a Ledger and Proximity Search.',
      recommendedNote: 'Once you master Levels 1 to 3',
    },
  },
  modules: {
    '01-fundamentos': {
      title: 'Fundamentals',
      shortDesc: 'The journey of a request, p95 latency and quick estimates.',
    },
    '02-comunicacion': {
      title: 'Communication',
      shortDesc: 'REST, gRPC, GraphQL, WebSockets, API Gateway and versioning, HTTP/3 (QUIC) and the Edge.',
    },
    '03-escalado': {
      title: 'Scaling',
      shortDesc: 'Load balancing, stateless services, caching and CDNs.',
    },
    '04-almacenamiento': {
      title: 'Storage',
      shortDesc:
        'SQL, 4 NoSQL families, B-Tree vs LSM, concurrency, sharding, consistency models, consensus (Quorum, Raft), logical clocks, NewSQL, Object Storage, full-text search and probabilistic structures (Bloom, HyperLogLog).',
    },
    '05-fiabilidad': {
      title: 'Reliability',
      shortDesc:
        'Rate limiting, retries, Circuit Breaker, Load Shedding, bulkheads, multi-region/DR (RPO, RTO), OpenTelemetry and chaos engineering.',
    },
    '07-seguridad': {
      title: 'Security',
      shortDesc:
        'Argon2id, OAuth/OIDC + PKCE, RBAC/ABAC, mTLS, OWASP Top 10:2025, SBOM/SLSA, post-quantum crypto, privacy (GDPR), crypto-shredding and the EU AI Act.',
    },
    '06-arquitectura': {
      title: 'Architecture',
      shortDesc:
        'Modular monolith, queues, Outbox/CDC, Sagas, streaming with Kafka and OLAP, RAG, FinOps and AI agents with MCP.',
    },
    '08-despliegue': {
      title: 'Deployment',
      shortDesc:
        'CI/CD, Blue/Green, Canary, containers and Kubernetes, IaC, GitOps, Serverless, and cost and energy (FinOps, carbon-aware).',
    },
    '09-sistemas-completos': {
      title: 'Complete Systems',
      shortDesc:
        '8 HLD+LLD cases: URLs, Chat, Booking, Feed, RAG, Notifications, Payments with a Ledger and Proximity with Geohash.',
    },
  },
}
