import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Agentes de IA y MCP» (lección `agentes-ia-mcp-ejecucion-durable`).
 * Fuentes verificadas (dic. 2026):
 * - OWASP Top 10 for LLM Applications 2026 (genai.owasp.org/llm2026/): LLM01:2026 Prompt Injection,
 *   LLM03:2026 Excessive Agency (mediación completa, aprobación humana, permisos mínimos).
 * - Especificación MCP 2026-07-28 (modelcontextprotocol.io/specification/latest): JSON-RPC 2.0,
 *   herramientas/recursos/prompts, descripciones de herramientas no confiables, consentimiento antes de invocar.
 * - Simon Willison, «The lethal trifecta for AI agents» (16 jun. 2025).
 * - Anthropic, «Building effective agents» (dic. 2024); docs de Temporal (Activities idempotentes).
 */
const section: ReferenceSection = {
  id: 'agentes-ia-mcp',
  category: 'Agentes de IA y MCP',
  title: '12. Agentes de IA 2026: bucle, herramientas, MCP y ejecución durable',
  subtitle:
    'Fuentes: OWASP Top 10 for LLM Applications 2026, especificación MCP 2026-07-28 y S. Willison, «The lethal trifecta» (2025).',
  headers: ['Concepto', 'Cuándo usarlo', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'Bucle del agente con tope',
      brief: 'Ciclo razonar → elegir herramienta → observar que tu runtime repite hasta terminar la tarea.',
      cells: [
        'Solo si los pasos no se conocen de antemano; si se conocen, flujo fijo en código',
        'Tope de pasos, tokens y tiempo en código; al tocarlo, escalar. Trampa: `while (true)`',
      ],
    },
    {
      term: 'Herramientas estrechas',
      brief: 'Funciones con un propósito y parámetros concretos, como buscar_pedido(id), en vez de run_sql o shell.',
      cells: [
        'Siempre que el agente toque sistemas reales',
        'Credencial mínima por herramienta y permisos del usuario. Trampa: `run_sql` con token de admin',
      ],
    },
    {
      term: 'MCP (Model Context Protocol)',
      brief: 'Protocolo abierto sobre JSON-RPC 2.0 que conecta apps con IA a servidores de herramientas, recursos y prompts.',
      cells: [
        'Cuando varias apps comparten herramientas o reusas servidores ya existentes',
        'Revisar origen, fijar versión, credencial propia; tratar descripciones de herramientas como no confiables',
      ],
    },
    {
      term: 'Agencia excesiva (LLM03:2026)',
      brief: 'Dar al agente más funciones, permisos o autonomía de los que su tarea necesita.',
      cells: [
        'Revisarla con cada herramienta o credencial nueva',
        'Autorizar en código (mediación completa), nunca preguntándole al modelo si puede',
      ],
    },
    {
      term: 'Inyección indirecta (LLM01:2026)',
      brief: 'Instrucciones maliciosas escondidas en datos que el agente lee: correos, webs, tickets o respuestas de herramientas.',
      cells: [
        'Asumirla siempre que el agente lea contenido externo',
        'Un filtro no basta: sandbox, permisos mínimos y cortar una pata del trío letal',
      ],
    },
    {
      term: 'Trío letal',
      brief: 'Datos privados + contenido no confiable + canal de salida reunidos en una misma tarea (Willison, 2025).',
      cells: [
        'Al revisar cada flujo de datos del agente antes de desplegarlo',
        'Ninguna tarea reúne las tres: si lee correos externos, sin salida libre a internet',
      ],
    },
    {
      term: 'Humano en el bucle',
      brief: 'El agente se detiene y una persona aprueba o rechaza una acción de alto riesgo.',
      cells: [
        'Acciones irreversibles o costosas: reembolsos sobre un tope, borrar datos, enviar fuera',
        'Mostrar la acción exacta y sus argumentos. Trampa: pedir aprobación para todo',
      ],
    },
    {
      term: 'Ejecución durable',
      brief: 'Historial persistente de pasos que permite reanudar una tarea caída sin repetir los ya completados.',
      cells: [
        'Tareas largas con efectos externos o aprobaciones que tardan horas o días',
        'Flujo determinista; LLM y APIs en Activities idempotentes: no es «exactamente una vez»',
      ],
    },
  ],
}

export default section
