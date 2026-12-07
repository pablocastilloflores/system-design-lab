import type { AiAuditCase } from '../challenges'

/**
 * Fuentes verificadas (diciembre de 2026):
 * - Terraform docs, «Refactor modules» y «moved block»: sin `moved`, un cambio de dirección se interpreta como
 *   destruir el recurso viejo y crear uno nuevo; con `moved` no se destruye.
 * - Terraform docs, «lifecycle»: `prevent_destroy` hace que Terraform rechace con error todo plan que destruya el recurso.
 * - AWS Lambda docs, «Best practices»: inicializar clientes y conexiones a BD fuera del handler para reutilizarlas.
 * - AWS Lambda docs, «Quotas»: 1,000 ejecuciones concurrentes por región por defecto.
 * - AWS Compute Blog, «Using Amazon RDS Proxy with AWS Lambda» (3 dic 2019).
 * - PostgreSQL docs, `max_connections`: normalmente 100 por defecto.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-iac-rename-destroy',
    number: 11,
    title: '11. Un rename «cosmético» en Terraform que borra la BD de producción',
    difficulty: 'Avanzado',
    context: 'La IA propuso este PR para «dar nombres más claros» al código de infraestructura y automatizar el despliegue:',
    aiCode: `# infra/db.tf — antes este recurso se llamaba aws_db_instance.main
resource "aws_db_instance" "pedidos" {
  engine              = "postgres"
  instance_class      = "db.t4g.medium"
  allocated_storage   = 50
  username            = "app"
  password            = var.db_password
  skip_final_snapshot = true
}

# .github/workflows/infra.yml — se ejecuta en cada push a main
      - run: terraform init && terraform apply -auto-approve # ⚠️`,
    question: 'El diff del PR solo cambia una palabra. ¿Qué ocurre en el siguiente push a `main`?',
    options: [
      'Nada grave: Terraform es declarativo, ve que la configuración es idéntica y solo actualiza el nombre en el estado.',
      'El `apply` falla porque el estado queda bloqueado por otro job; basta con reintentar el pipeline.',
      'Sin un bloque `moved`, Terraform ve un recurso nuevo: el plan propone destruir `aws_db_instance.main` y crear otra BD vacía; `-auto-approve` lo aplica sin que nadie lea el plan y `skip_final_snapshot = true` impide recuperar los datos.',
    ],
    correctIndex: 2,
    whyItFails:
      'Terraform identifica cada recurso por su dirección en el estado; cambiarla sin `moved` equivale a borrar uno y crear otro («1 to add, 1 to destroy»). En el PR parece un cambio de etiqueta, y el pipeline aplica sin revisión humana del plan.',
    correctFix:
      'Añadir `moved { from = aws_db_instance.main  to = aws_db_instance.pedidos }`, proteger la BD con `lifecycle { prevent_destroy = true }` y `deletion_protection = true`, y en CI publicar `terraform plan -out=tfplan` en el PR para aplicar ese mismo `tfplan` solo tras aprobación.',
    verificationProof:
      'El `terraform plan` del PR debe mostrar «has moved to aws_db_instance.pedidos» y «0 to add, 0 to change, 0 to destroy». Prueba negativa: quitar el `moved` en una rama y comprobar que el plan falla con error por `prevent_destroy`.',
  },
  {
    id: 'audit-serverless-conexion-bd',
    number: 12,
    title: '12. Función serverless que agota las conexiones de PostgreSQL en un pico',
    difficulty: 'Intermedio',
    context: 'La IA generó esta función AWS Lambda (Node.js) para consultar el estado de un pedido:',
    aiCode: `import { Client } from 'pg'

export const handler = async (event) => {
  const { orderId } = JSON.parse(event.body)
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect() // ⚠️ ¿cuántas de estas existen durante un pico?
  const { rows } = await client.query(
    'SELECT status FROM orders WHERE id = $1', [orderId]
  )
  return { statusCode: 200, body: JSON.stringify(rows[0]) }
}`,
    question: 'En pruebas responde bien. ¿Qué pasa cuando llega el pico de Black Friday?',
    options: [
      'Solo habrá arranques en frío más lentos; se resuelve activando Provisioned Concurrency.',
      'Cada invocación abre una conexión nueva y nunca la cierra; con cientos de instancias concurrentes (Lambda permite 1,000 por región por defecto) se supera el `max_connections` de PostgreSQL (normalmente 100) y la BD rechaza clientes, también los de otros servicios.',
      'Falla siempre, porque una función serverless no puede conectarse a una base de datos relacional.',
    ],
    correctIndex: 1,
    whyItFails:
      'Las conexiones abiertas dentro del handler no se reutilizan entre invocaciones y, sin `client.end()`, quedan abiertas mientras su entorno de ejecución sigue vivo. Serverless escala instancias mucho más rápido de lo que PostgreSQL puede aceptar conexiones, y calentar instancias no cambia eso.',
    correctFix:
      'Crear el cliente fuera del handler (AWS lo recomienda para reutilizarlo en el mismo entorno) con un pool de 1 conexión por instancia, poner RDS Proxy o PgBouncer entre las funciones y la BD, y fijar concurrencia reservada acorde a lo que la BD soporta.',
    verificationProof:
      'Prueba de carga con 500 invocaciones concurrentes mientras se consulta `SELECT count(*) FROM pg_stat_activity`: antes aparece «sorry, too many clients already»; después el conteo se mantiene estable bajo el límite y no hay respuestas 5xx.',
  },
]

export default audits
