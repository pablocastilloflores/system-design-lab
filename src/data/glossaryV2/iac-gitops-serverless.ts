import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Configuration drift': {
      term: 'Configuration drift (deriva de configuración)',
      simple:
        'Diferencia silenciosa entre la infraestructura que crees tener y la que realmente existe, causada por cambios hechos a mano que nadie registró.',
    },
    'Infraestructura como Código': {
      term: 'Infraestructura como Código (IaC)',
      simple:
        'Definir servidores, redes, bases de datos y permisos en archivos de texto versionados en Git, que una herramienta aplica de forma repetible (por ejemplo, Terraform u OpenTofu).',
    },
    'Estado de IaC': {
      term: 'Estado de IaC (archivo de estado)',
      simple:
        'Archivo donde la herramienta de IaC anota qué recurso real corresponde a cada bloque de código. Debe vivir en un almacenamiento remoto, con bloqueo y cifrado, porque puede contener secretos.',
    },
    GitOps: {
      term: 'GitOps',
      simple:
        'Operar el sistema desde Git: el estado deseado está declarado en un repositorio y un agente (Argo CD, Flux) lo lee y corrige continuamente cualquier diferencia con lo que corre de verdad.',
    },
    Serverless: {
      term: 'Serverless (sin servidor)',
      simple:
        'Modelo en el que subes una función o un contenedor y el proveedor crea y apaga instancias según las peticiones; pagas por uso y no administras servidores.',
    },
    'Arranque en frío': {
      term: 'Arranque en frío (cold start)',
      simple:
        'Retraso extra de una petición cuando no hay una instancia lista y hay que crear una, cargar el runtime y ejecutar el código de inicio antes de responder.',
    },
    'Lock-in': {
      term: 'Lock-in (dependencia del proveedor)',
      simple:
        'Lo que te costaría mudarte a otro proveedor: cuanto más usas servicios y formatos propios de una nube, más trabajo implica salir de ella.',
    },
    'Carga cognitiva': {
      term: 'Carga cognitiva',
      simple:
        'Esfuerzo mental que una tarea le exige a un equipo antes de poder aportar valor; si cada equipo debe dominar toda la infraestructura, queda poco espacio para el producto.',
    },
    'Platform engineering': {
      term: 'Platform engineering (ingeniería de plataformas)',
      simple:
        'Disciplina que construye una plataforma interna, tratada como producto, para que los equipos de desarrollo desplieguen y operen sus servicios con autoservicio y menos carga cognitiva.',
    },
    'Golden path': {
      term: 'Golden path (camino dorado)',
      simple:
        'Ruta recomendada y con soporte para una tarea común (crear un servicio, una web), con plantilla, pipeline e infraestructura listos. Puedes salirte, pero pierdes el soporte.',
    },
  },
  aliases: {
    'configuration drift': 'Configuration drift',
    'deriva de configuración': 'Configuration drift',
    'Deriva de configuración': 'Configuration drift',
    IaC: 'Infraestructura como Código',
    'infraestructura como código': 'Infraestructura como Código',
    'archivo de estado': 'Estado de IaC',
    serverless: 'Serverless',
    'arranque en frío': 'Arranque en frío',
    'arranques en frío': 'Arranque en frío',
    'Arranques en frío': 'Arranque en frío',
    'cold start': 'Arranque en frío',
    'lock-in': 'Lock-in',
    'carga cognitiva': 'Carga cognitiva',
    'golden path': 'Golden path',
    'golden paths': 'Golden path',
    'Golden paths': 'Golden path',
    'camino dorado': 'Golden path',
  },
}

export default ext
