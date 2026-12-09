import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    Contenedor: {
      term: 'Contenedor (Container)',
      simple:
        'Proceso aislado que lleva tu app con todas sus dependencias y comparte el núcleo (kernel) del sistema anfitrión. Pesa megabytes y arranca en segundos, a diferencia de una máquina virtual.',
    },
    'Imagen de contenedor': {
      term: 'Imagen de contenedor',
      simple:
        'Paquete inmutable de solo lectura, hecho de capas (sistema base, runtime, librerías, tu código), del que nacen los contenedores. Se guarda en un registro y se descarga igual en cualquier máquina.',
    },
    OCI: {
      term: 'OCI (Open Container Initiative)',
      simple:
        'Proyecto de la Linux Foundation, creado en 2015, que estandariza el formato de las imágenes, cómo se ejecutan los contenedores y cómo se distribuyen. Gracias a él, una imagen hecha con Docker corre en otros entornos.',
    },
    'Orquestador de contenedores': {
      term: 'Orquestador de contenedores',
      simple:
        'Sistema que decide en qué máquina corre cada contenedor, reinicia los que fallan, reparte el tráfico y actualiza versiones. Kubernetes es el más usado.',
    },
    'Bucle de reconciliación': {
      term: 'Bucle de reconciliación (estado deseado)',
      simple:
        'Ciclo que compara sin parar el estado real con el que declaraste («quiero 3 copias») y corrige la diferencia por su cuenta, por ejemplo arrancando una copia nueva si una murió.',
    },
    Pod: {
      term: 'Pod (Kubernetes)',
      simple:
        'Unidad mínima que ejecuta Kubernetes: uno o más contenedores que comparten red y viven y mueren juntos. Es desechable: si muere, se crea otro con otra IP.',
    },
    Deployment: {
      term: 'Deployment (Kubernetes)',
      simple:
        'Objeto de Kubernetes que declara cuántas réplicas de un Pod quieres y con qué imagen. Su controlador crea o borra Pods hasta cumplirlo y actualiza versiones de forma gradual.',
    },
    Probe: {
      term: 'Probe (sonda de salud de Kubernetes)',
      simple:
        'Revisión periódica a un contenedor. La de liveness lo reinicia si se colgó; la de readiness lo saca del tráfico mientras no puede atender; la de startup da tiempo a que arranque.',
    },
    'Rolling update': {
      term: 'Rolling update (actualización gradual)',
      simple:
        'Estrategia por defecto de un Deployment: reemplaza los Pods viejos por nuevos de a poco, retirando los viejos solo cuando los nuevos están listos, sin cortar el servicio.',
    },
    HPA: {
      term: 'HPA (Horizontal Pod Autoscaler)',
      simple:
        'Controlador de Kubernetes que sube o baja el número de réplicas comparando una métrica (por ejemplo, el % de CPU sobre lo reservado) con un objetivo.',
    },
    Namespace: {
      term: 'Namespace (Kubernetes)',
      simple:
        'Espacio con nombre dentro de un clúster para separar equipos o entornos, con sus propios permisos y cuotas. Por sí solo no aísla la red.',
    },
  },
  aliases: {
    contenedor: 'Contenedor',
    contenedores: 'Contenedor',
    Contenedores: 'Contenedor',
    'imagen de contenedor': 'Imagen de contenedor',
    'imágenes de contenedor': 'Imagen de contenedor',
    'Imágenes de contenedor': 'Imagen de contenedor',
    'Open Container Initiative': 'OCI',
    'orquestador de contenedores': 'Orquestador de contenedores',
    'orquestadores de contenedores': 'Orquestador de contenedores',
    'bucle de reconciliación': 'Bucle de reconciliación',
    'bucles de reconciliación': 'Bucle de reconciliación',
    Pods: 'Pod',
    Deployments: 'Deployment',
    probe: 'Probe',
    probes: 'Probe',
    Probes: 'Probe',
    Liveness: 'Probe',
    liveness: 'Probe',
    'rolling update': 'Rolling update',
    'Horizontal Pod Autoscaler': 'HPA',
    namespace: 'Namespace',
    namespaces: 'Namespace',
    Namespaces: 'Namespace',
  },
}

export default ext
