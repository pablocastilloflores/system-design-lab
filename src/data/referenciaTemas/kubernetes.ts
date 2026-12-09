import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Contenedores y Kubernetes» (lección `contenedores-kubernetes`).
 * Comportamientos por defecto verificados en kubernetes.io (diciembre de 2026):
 * - «Update a Deployment Without Downtime»: RollingUpdate es la estrategia por defecto; maxUnavailable y maxSurge
 *   valen 25 % por defecto (maxUnavailable redondea hacia abajo, maxSurge hacia arriba).
 * - «Liveness, Readiness, and Startup Probes»: si un contenedor no define una sonda, su resultado se considera Success;
 *   la startup probe pospone liveness y readiness hasta que tiene éxito.
 * - «Horizontal Pod Autoscaling»: ciclo de 15 s por defecto; sin request del recurso no actúa sobre esa métrica.
 * - «Resource Management for Pods and Containers»: límite de memoria → OOM kill; límite de CPU → throttling.
 * - «Images»: evitar `:latest` en producción; usar una etiqueta con significado y/o un digest.
 */
const section: ReferenceSection = {
  id: 'kubernetes-produccion',
  category: 'Contenedores y Kubernetes',
  title: '10. Kubernetes en producción: piezas, sondas, recursos y escalado',
  subtitle: 'Fuente principal: documentación oficial de Kubernetes (kubernetes.io), consultada en diciembre de 2026.',
  headers: ['Pieza', 'Qué hace / cuándo usarla', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'Pod',
      brief: 'Unidad mínima: uno o más contenedores que comparten red y viven y mueren juntos.',
      cells: [
        'Corre tus contenedores; es desechable y al recrearse cambia de IP',
        'No crearlo suelto ni guardar estado dentro: usa un Deployment y deja datos en BD o caché',
      ],
    },
    {
      term: 'Deployment',
      brief: 'Declara cuántas réplicas de un Pod quieres y con qué imagen; su controlador lo cumple.',
      cells: [
        'Mantiene N réplicas de una imagen y actualiza su versión',
        'Fija versión o digest: con `:latest` cuesta saber qué corre y hacer rollback',
      ],
    },
    {
      term: 'Service',
      brief: 'Nombre y dirección estables que reparten el tráfico entre los Pods listos.',
      cells: [
        'Balanceador interno: los clientes llaman a «api», no a IPs de Pods',
        'Sin readiness probe, el Pod cuenta como listo apenas arranca el contenedor',
      ],
    },
    {
      term: 'Probes: liveness · readiness · startup',
      brief: 'Revisiones periódicas: reiniciar si se colgó, sacar del tráfico o dar tiempo a arrancar.',
      cells: [
        'Liveness reinicia; readiness saca del Service; startup pausa a las otras dos',
        'Liveness solo del propio proceso: si consulta la BD, provoca reinicios en cascada',
      ],
    },
    {
      term: 'Requests / limits',
      brief: 'Request: recursos reservados para ubicar el Pod. Limit: techo que no puede superar.',
      cells: [
        'Request decide el nodo; sobre el limit, memoria → OOM kill y CPU → se frena',
        'Mide el uso real: requests infladas desperdician nodos; sin request de CPU, el HPA no actúa',
      ],
    },
    {
      term: 'HPA',
      brief: 'Autoescalador que sube o baja réplicas comparando una métrica con un objetivo.',
      cells: [
        'Revisa cada 15 s por defecto; el % de CPU se mide sobre el request',
        'No salva una BD saturada y escalar tarda: deja margen para picos súbitos',
      ],
    },
    {
      term: 'Rolling update',
      brief: 'Estrategia por defecto: reemplaza Pods viejos por nuevos de a poco, sin cortar el servicio.',
      cells: [
        'Por defecto, máx. 25 % de réplicas fuera y 25 % extra durante el cambio',
        'Solo mira la readiness: una versión «lista» que responde mal llega a todos',
      ],
    },
    {
      term: 'PaaS o Kubernetes gestionado',
      brief: 'Plataformas donde otro opera los servidores o el plano de control del clúster (GKE, EKS, AKS).',
      cells: [
        'Equipo pequeño o pocas apps: PaaS o funciones; si necesitas K8s, uno gestionado',
        'Adoptar K8s «porque lo usan las grandes» sin nadie en el equipo que pueda operarlo',
      ],
    },
  ],
}

export default section
