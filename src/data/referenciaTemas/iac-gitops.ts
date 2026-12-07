import type { ReferenceSection } from '../referenceTables'

/**
 * Fuentes verificadas (diciembre de 2026):
 * - Terraform docs: `moved`, `lifecycle.prevent_destroy`, backend S3 (`use_lockfile`; bloqueo con DynamoDB obsoleto).
 * - OpenGitOps Principles v1.0.0; Argo CD docs, «Automated Sync Policy» (`selfHeal`, `prune` desactivado por defecto).
 * - AWS Lambda docs, «Best practices» y «Quotas»; AWS Compute Blog, «Using Amazon RDS Proxy with AWS Lambda» (2019).
 * - Cloud Run docs, «Set minimum instances»: las instancias mínimas reducen arranques en frío y se facturan ociosas.
 * - CNCF TAG App Delivery, «Platforms White Paper» (2023).
 */
const section: ReferenceSection = {
  id: 'iac-gitops-referencia',
  category: 'Despliegue e infraestructura',
  title: '11. IaC, GitOps y Serverless: qué automatizar y dónde ejecutar',
  subtitle:
    'Basada en la documentación de Terraform, Argo CD, AWS Lambda y Cloud Run (2026), OpenGitOps v1.0.0 y el CNCF Platforms White Paper (2023).',
  headers: ['Concepto', 'Cuándo usarlo', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'IaC declarativa (Terraform / OpenTofu)',
      brief: 'Describir en código versionado el resultado deseado; la herramienta calcula el diff y lo aplica.',
      cells: [
        'Todo entorno con usuarios o que haya que repetir (otra región, pre-producción, recuperación)',
        'Leer el plan en cada PR: renombrar sin `moved` destruye y recrea; usa `prevent_destroy` en BD',
      ],
    },
    {
      term: 'Estado remoto con bloqueo',
      brief: 'Archivo que une cada bloque de código con su recurso real, guardado fuera de la laptop y con candado.',
      cells: [
        'Desde el primer día en cuanto trabaje más de una persona o un pipeline',
        'Nunca en Git ni local: guarda secretos en texto plano; cífralo, bloquéalo y restringe el acceso',
      ],
    },
    {
      term: 'Configuration drift',
      brief: 'Diferencia silenciosa entre lo declarado en código y lo que realmente existe, por cambios hechos a mano.',
      cells: [
        'Detectarla con `plan` periódico o con el agente GitOps antes de que cause un incidente',
        'El arreglo urgente a mano también va a Git; si no, el agente lo revierte y el incidente vuelve',
      ],
    },
    {
      term: 'GitOps (Argo CD / Flux)',
      brief: 'Git es la fuente de verdad y un agente dentro del clúster lee el repo y reconcilia continuamente.',
      cells: [
        'Muchos servicios, entornos o equipos sobre Kubernetes; auditoría y rollback por commit',
        'Modelo pull: las llaves no salen del clúster; en Argo CD la autocorrección (`selfHeal`) se activa aparte',
      ],
    },
    {
      term: 'Serverless (funciones)',
      brief: 'Subes una función y el proveedor crea y apaga instancias según las peticiones; pagas por uso.',
      cells: [
        'Tráfico esporádico o por eventos: webhooks, archivos subidos, tareas nocturnas',
        'Cada instancia abre sus conexiones: reutiliza fuera del handler y usa RDS Proxy o PgBouncer',
      ],
    },
    {
      term: 'Arranque en frío y mitigaciones',
      brief: 'Retraso extra cuando no hay instancia lista y hay que crearla, cargar el runtime y el código de inicio.',
      cells: [
        'Mitigar si la latencia de cola importa: Provisioned Concurrency, SnapStart, instancias mínimas',
        'Instancias calientes se pagan aunque estén ociosas: es el mismo trade-off con otra perilla',
      ],
    },
    {
      term: 'Contenedores gestionados (Cloud Run)',
      brief: 'Ejecutar tu imagen de contenedor sin administrar nodos; el proveedor escala, incluso a cero.',
      cells: [
        'Servicios HTTP con tráfico estable y un equipo pequeño que no quiere operar un clúster',
        'Imagen portable (menos lock-in); sube a Kubernetes solo cuando un límite real te obligue',
      ],
    },
    {
      term: 'Plataforma interna (golden path)',
      brief: 'Producto interno con rutas recomendadas y autoservicio para que los equipos publiquen sin dominarlo todo.',
      cells: [
        'Varios equipos repiten la misma infraestructura y la carga cognitiva frena el producto',
        'Tratarla como producto y medir adopción; con 2–3 equipos basta una plantilla y un pipeline',
      ],
    },
  ],
}

export default section
