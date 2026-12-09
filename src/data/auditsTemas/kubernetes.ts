import type { AiAuditCase } from '../challenges'

/**
 * Auditorías del tema «Contenedores y Kubernetes» (lección `contenedores-kubernetes`).
 * Fuentes verificadas (kubernetes.io, consultadas en diciembre de 2026):
 * - «Horizontal Pod Autoscaling»: si los contenedores no declaran el request del recurso, la utilización
 *   de CPU no está definida y el autoescalador no actúa sobre esa métrica; ciclo de 15 s por defecto.
 * - «Resource Management for Pods and Containers»: el scheduler usa los requests; el límite de memoria
 *   se hace cumplir con OOM kill y el de CPU frenando (throttling).
 * - «Images»: evitar `:latest` en producción; con `:latest`, `imagePullPolicy` pasa a `Always`.
 * - «Liveness, Readiness, and Startup Probes»: una liveness mal implementada puede causar fallos en cascada;
 *   la liveness pasa si la app está sana y la readiness además revisa los servicios de los que depende.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-hpa-sin-requests',
    number: 9,
    title: '9. HPA que nunca escala: Deployment sin requests de CPU',
    difficulty: 'Intermedio',
    context: 'La IA generó este Deployment con autoescalado para la API de pedidos:',
    aiCode: `    spec:
      containers:
        - name: api
          image: registry.example.com/api:latest
          resources:
            limits: { memory: "512Mi" } # ⚠️ ¿y la CPU?
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 70 } }`,
    question:
      'En el pico del Black Friday la CPU de los 2 Pods llega al 95 % y el HPA no crea ninguna réplica nueva. ¿Por qué?',
    options: [
      '`minReplicas: 2` actúa como techo: el HPA nunca puede pasar del mínimo declarado.',
      'Ningún contenedor declara `resources.requests.cpu`: el % de uso se calcula sobre lo pedido, así que queda sin definir y el HPA no actúa sobre la CPU.',
      'La etiqueta `:latest` impide que el HPA cree Pods porque no sabe qué imagen descargar.',
    ],
    correctIndex: 1,
    whyItFails:
      '`averageUtilization: 70` significa «70 % del request de CPU». Sin request, la documentación de Kubernetes indica que la utilización no está definida y el autoescalador no hace nada con esa métrica. Además, el scheduler no reserva CPU para estos Pods y puede apilarlos en un nodo ya saturado.',
    correctFix:
      'Declarar `requests` medidos con el uso real (p. ej. `cpu: "250m"`, `memory: "256Mi"`) junto al límite de memoria, y revisar si un `LimitRange` del namespace ya impone valores. De paso, fijar la imagen a una versión o digest (`api:1.5.0` o `api@sha256:...`): con `:latest`, cada Pod nuevo que crea el HPA puede descargar código distinto.',
    verificationProof:
      '`kubectl describe hpa api` debe mostrar el % de CPU actual en vez de `<unknown>`. Luego, una prueba de carga que supere el 70 % debe verse en `kubectl get hpa api -w` subiendo las réplicas por encima de 2, y bajarlas al terminar.',
  },
  {
    id: 'audit-liveness-bd',
    number: 10,
    title: '10. Liveness probe que consulta la BD: reinicios en cascada',
    difficulty: 'Avanzado',
    context: 'La IA propuso esta sonda de salud para los 6 Pods de la API:',
    aiCode: `        livenessProbe:
          httpGet: { path: /health, port: 8080 }
          periodSeconds: 5
          timeoutSeconds: 1
          failureThreshold: 3

// health.ts (Express)
app.get('/health', async (_req, res) => {
  await db.query('SELECT 1'); // ⚠️ dependencia externa en la liveness
  res.send('ok');
});`,
    question:
      'Durante un backup, la base de datos tarda 2 s en responder cada consulta. ¿Qué les pasa a los 6 Pods de la API?',
    options: [
      'Nada grave: si `/health` falla, Kubernetes solo deja de enviarles tráfico hasta que la BD se recupere, sin reiniciarlos.',
      'Kubernetes detecta que el problema es la BD y la mueve a un nodo más rápido.',
      'Las 6 liveness superan el timeout de 1 s a la vez: Kubernetes reinicia todos los Pods sanos, que al volver reconectan contra la BD lenta y la cargan más. Un problema de latencia se convierte en caída total.',
    ],
    correctIndex: 2,
    whyItFails:
      'La liveness responde «¿hay que reiniciar este proceso?», y reiniciar la API no acelera la BD. La documentación de Kubernetes advierte que una liveness mal implementada causa fallos en cascada: reinicios bajo carga y más presión sobre los Pods que quedan. Además, sin readiness probe, cada Pod reiniciado recibe tráfico apenas arranca.',
    correctFix:
      'Separar sondas: `livenessProbe` a `/livez`, que solo comprueba que el propio proceso responde (sin E/S externa); `readinessProbe` a `/readyz`, que puede revisar la BD con un timeout corto para sacar el Pod del Service sin reiniciarlo. Si la app tarda en arrancar, añadir una `startupProbe`.',
    verificationProof:
      'En staging, inyectar 2 s de latencia hacia la BD (p. ej. con un proxy de fallos como Toxiproxy) y observar `kubectl get pods -w`: la columna RESTARTS debe seguir en 0 mientras los Pods salen y vuelven del Service según su readiness.',
  },
]

export default audits
