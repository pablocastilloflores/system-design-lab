import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Multi-región y recuperación ante desastres» (lección `multi-region-recuperacion-desastres`),
 * con el vocabulario de la lección `consenso-quorum-lider` (split-brain, mayoría, término, lease, fencing token).
 * Fuentes verificadas (consultadas en diciembre de 2026):
 * - GitHub, «October 21 post-incident analysis» (2018): 43 s de corte de red, primarios promovidos en la otra costa
 *   y escrituras sin replicar en ambos lados. https://github.blog/news-insights/company-news/oct21-post-incident-analysis/
 * - M. Kleppmann, «How to do distributed locking» (2016): lease que vence durante una pausa, tokens 33 y 34; el
 *   almacenamiento rechaza el token menor. https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
 * - Patroni, «DCS Failsafe Mode» (docs, consultadas 2026): si el primario no puede actualizar el leader lock, se degrada
 *   de inmediato a solo lectura, antes de que el lock venza, para evitar split-brain.
 *   https://patroni.readthedocs.io/en/master/dcs_failsafe_mode.html
 * - AWS, «Disaster Recovery of Workloads on AWS» (2021): con replicación asíncrona el RPO es «casi cero», no cero.
 *   https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-failover-sin-fencing',
    number: 17,
    title: '17. Failover entre regiones sin cercar al primario viejo: split-brain',
    difficulty: 'Avanzado',
    context:
      'La IA generó este script de failover que corre cada 5 s en un monitor de la región us-west, con la réplica de PostgreSQL en replicación asíncrona:',
    aiCode: `let failures = 0;

async function checkAndFailover() {
  const ok = await pingWithTimeout(PRIMARY_US_EAST, 2000);
  if (ok) { failures = 0; return; }
  if (++failures < 3) return;

  // ⚠️ ¿y el primario de us-east?
  await replicaUsWest.query('SELECT pg_promote()');
  await dns.upsert('db.internal', REPLICA_US_WEST_IP, { ttl: 60 });
  log.info('Failover completo: us-west es el nuevo primario (RPO 0)');
}

setInterval(checkAndFailover, 5000);`,
    question:
      'Un corte de red de 40 s aísla al monitor de us-east, pero el primario de us-east sigue vivo y los servidores de la app en esa región lo siguen alcanzando. ¿Qué pasa?',
    options: [
      'Nada grave: tras 3 pings fallidos se promueve us-west y el DNS manda a todos allí, así que us-east deja de recibir escrituras en ese mismo instante.',
      'Solo es un falso positivo por el timeout de 2 s: subiéndolo a 10 s el script ya no puede promover una réplica mientras el primario sigue vivo.',
      'Split-brain: us-east nunca se entera de que lo reemplazaron y sigue aceptando escrituras de su app y de clientes con el DNS en caché, mientras us-west acepta otras. Al volver la red hay dos historias imposibles de unir, y lo no replicado antes del corte se pierde.',
    ],
    correctIndex: 2,
    whyItFails:
      'Un ping fallido no distingue «muerto» de «inalcanzable desde aquí»: un solo monitor decide sin mayoría y nada impide que el primario viejo siga escribiendo, como le pasó a GitHub en 2018. Además el log miente: con replicación asíncrona, las escrituras confirmadas en us-east que aún no llegaron a us-west se pierden al promover, así que el RPO es el retraso de replicación, no 0.',
    correctFix:
      'Delegar la decisión a un gestor con consenso (p. ej. Patroni con etcd de 3 miembros en 3 sitios): solo promueve quien obtiene la mayoría, y el primario que no puede renovar su lease se degrada solo a solo lectura. Cercar también al viejo (STONITH: apagarlo o cortarle la red) y hacer que el almacenamiento rechace escrituras con un término o fencing token menor. Declarar el RPO real; si el negocio exige 0, pagar replicación síncrona entre regiones con su latencia.',
    verificationProof:
      'En staging, cortar con iptables o Toxiproxy la red entre us-east y el resto mientras un generador escribe filas con un id único en ambas regiones. Tras el failover, un INSERT directo al primario viejo debe fallar (solo lectura o token viejo rechazado) y, al restaurar la red, us-east no debe tener ninguna escritura confirmada después de la promoción.',
  },
]

export default audits
