import type { GlossaryExtension } from '../glossary'

/**
 * Términos nuevos de la lección v2 «Agentes de IA: herramientas, MCP y ejecución durable».
 * `Reglamento de IA`, `Sistema de IA de alto riesgo` y `GPAI` volvieron aquí desde `privacidad-cumplimiento`
 * junto con el paso del Reglamento de IA de la UE.
 */
const ext: GlossaryExtension = {
  entries: {
    'Agente de IA': {
      term: 'Agente de IA',
      simple:
        'Sistema en el que un LLM decide por sí mismo qué pasos dar y qué herramientas usar (buscar, llamar APIs, escribir datos) hasta cumplir una tarea. A diferencia de un asistente que solo responde, actúa: cada acción tiene efectos reales.',
    },
    'Agencia excesiva': {
      term: 'Agencia excesiva (Excessive Agency)',
      simple:
        'Riesgo de darle a un sistema con LLM más funciones, permisos o autonomía de los necesarios: si el modelo se equivoca o lo manipulan, el daño llega hasta donde llegan sus permisos. Es la entrada LLM03 del Top 10 de OWASP para aplicaciones LLM (2026).',
    },
    'Llamada a herramienta': {
      term: 'Llamada a herramienta (Tool calling)',
      simple:
        'Cuando el LLM, en lugar de contestar con texto, devuelve una petición estructurada («llama a buscar_pedido con id=42»). Tu código la valida, la ejecuta y le devuelve el resultado al modelo. El modelo nunca ejecuta nada por sí solo.',
    },
    MCP: {
      term: 'MCP (Model Context Protocol)',
      simple:
        'Protocolo abierto (JSON-RPC 2.0) para conectar aplicaciones con LLM a herramientas y datos externos: un servidor MCP expone herramientas, recursos y plantillas de prompt, y cualquier aplicación compatible puede usarlas sin una integración a medida.',
    },
    Sandbox: {
      term: 'Sandbox (Aislamiento de ejecución)',
      simple:
        'Entorno cerrado donde se ejecuta el agente o el código que genera: sin acceso a tus credenciales, con un sistema de archivos propio y una red limitada a destinos permitidos. Si algo sale mal, el daño queda dentro de la caja.',
    },
    'Inyección indirecta': {
      term: 'Inyección indirecta de prompt',
      simple:
        'Variante de Prompt Injection en la que las instrucciones maliciosas no las escribe el usuario: vienen escondidas en datos que el agente lee con sus herramientas (una página web, un correo, un ticket, un PDF).',
    },
    'Trío letal': {
      term: 'Trío letal (Lethal trifecta)',
      simple:
        'Combinación peligrosa descrita por Simon Willison (2025): un agente con acceso a datos privados, expuesto a contenido no confiable y con capacidad de comunicarse hacia fuera. Con las tres juntas, un atacante puede hacer que el agente le envíe tus datos.',
    },
    'Humano en el bucle': {
      term: 'Humano en el bucle (Human-in-the-loop)',
      simple:
        'Punto de control en el que el agente se detiene y una persona aprueba o rechaza la acción antes de ejecutarla. Se reserva para acciones de alto impacto o irreversibles.',
    },
    'Ejecución durable': {
      term: 'Ejecución durable (Durable execution)',
      simple:
        'Forma de ejecutar procesos largos en la que cada paso completado y su resultado quedan registrados. Si el proceso se cae, otro lo reanuda desde el último paso registrado, sin repetir los que ya hizo. Ejemplos: Temporal y Restate.',
    },
    'Gateway de modelos': {
      term: 'Gateway de modelos (AI gateway)',
      simple:
        'Punto único por el que pasan todas las llamadas a modelos de IA: elige qué modelo atiende cada tarea, aplica cuotas, cambia de proveedor si uno cae y registra costo y trazas. Ejemplo: LiteLLM.',
    },
    SLM: {
      term: 'SLM (Small Language Model)',
      simple:
        'Modelo de lenguaje pequeño, a menudo abierto, más barato y rápido que un modelo grande. Rinde bien en tareas acotadas (clasificar, resumir, extraer), pero no en razonamiento de muchos pasos.',
    },
    'Evaluación de trayectorias': {
      term: 'Evaluación de trayectorias',
      simple:
        'Evaluar no solo la respuesta final de un agente, sino el camino completo: qué herramientas llamó, con qué argumentos, en qué orden, cuántos pasos y cuánto costó.',
    },
    'Reglamento de IA': {
      term: 'Reglamento de IA de la UE (EU AI Act)',
      simple:
        'Reglamento (UE) 2024/1689: la ley europea que regula los sistemas de IA según su nivel de riesgo (prácticas prohibidas, alto riesgo, transparencia y riesgo mínimo). Aplica también a empresas de fuera de la UE si su sistema se ofrece o su salida se usa en la Unión. Sus fechas se ajustaron con el Reglamento (UE) 2026/1744.',
    },
    'Sistema de IA de alto riesgo': {
      term: 'Sistema de IA de alto riesgo',
      simple:
        'En el Reglamento de IA de la UE, un sistema que se usa en áreas sensibles del anexo III (empleo, educación, crédito, biometría, justicia…) o que es componente de seguridad de un producto regulado. Debe cumplir requisitos de gestión de riesgos, datos, documentación, registro de eventos, supervisión humana y robustez.',
    },
    GPAI: {
      term: 'GPAI (modelo de IA de uso general)',
      simple:
        'Modelo entrenado con grandes volúmenes de datos que sirve para muchas tareas distintas y se integra en otros sistemas (por ejemplo, un modelo de lenguaje grande). Su proveedor tiene obligaciones propias en el Reglamento de IA de la UE: documentación, información para quien construye encima, política de derechos de autor y resumen de los datos de entrenamiento.',
    },
  },
  aliases: {
    'agente de IA': 'Agente de IA',
    'agentes de IA': 'Agente de IA',
    'Agentes de IA': 'Agente de IA',
    'agencia excesiva': 'Agencia excesiva',
    'Excessive Agency': 'Agencia excesiva',
    'llamada a herramienta': 'Llamada a herramienta',
    'llamadas a herramientas': 'Llamada a herramienta',
    'Llamadas a herramientas': 'Llamada a herramienta',
    'tool calling': 'Llamada a herramienta',
    'Tool calling': 'Llamada a herramienta',
    'Model Context Protocol': 'MCP',
    sandbox: 'Sandbox',
    sandboxing: 'Sandbox',
    Sandboxing: 'Sandbox',
    'inyección indirecta': 'Inyección indirecta',
    'inyección de prompt indirecta': 'Inyección indirecta',
    'Inyección de prompt indirecta': 'Inyección indirecta',
    'trío letal': 'Trío letal',
    'lethal trifecta': 'Trío letal',
    'humano en el bucle': 'Humano en el bucle',
    'Human-in-the-loop': 'Humano en el bucle',
    'human-in-the-loop': 'Humano en el bucle',
    'ejecución durable': 'Ejecución durable',
    'Durable execution': 'Ejecución durable',
    'durable execution': 'Ejecución durable',
    'gateway de modelos': 'Gateway de modelos',
    'AI gateway': 'Gateway de modelos',
    'Small Language Model': 'SLM',
    SLMs: 'SLM',
    'evaluación de trayectorias': 'Evaluación de trayectorias',
    'EU AI Act': 'Reglamento de IA',
    'AI Act': 'Reglamento de IA',
    'Reglamento de IA de la UE': 'Reglamento de IA',
    'sistema de IA de alto riesgo': 'Sistema de IA de alto riesgo',
    'sistemas de IA de alto riesgo': 'Sistema de IA de alto riesgo',
    'Sistemas de IA de alto riesgo': 'Sistema de IA de alto riesgo',
    'modelo de IA de propósito general': 'GPAI',
    'Modelo de IA de propósito general': 'GPAI',
    'modelos de IA de propósito general': 'GPAI',
    'modelo de IA de uso general': 'GPAI',
    'modelos de IA de uso general': 'GPAI',
    'Modelos de IA de uso general': 'GPAI',
  },
}

export default ext
