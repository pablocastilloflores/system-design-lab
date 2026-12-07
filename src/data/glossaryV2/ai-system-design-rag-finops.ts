import type { GlossaryExtension } from '../glossary'

/** Términos nuevos de la lección v2 «AI System Design: RAG en producción y FinOps». */
const ext: GlossaryExtension = {
  entries: {
    LLM: {
      term: 'LLM (Large Language Model)',
      simple:
        'Modelo de lenguaje grande: predice el siguiente fragmento de texto (token) a partir de lo que leyó al entrenarse. Solo "sabe" lo que vio hasta su fecha de corte; tus documentos privados no están ahí.',
    },
    'Alucinación': {
      term: 'Alucinación (de un LLM)',
      simple:
        'Respuesta fluida y segura que no está respaldada por ninguna fuente: el modelo genera el texto más probable aunque no conozca el dato real.',
    },
    Chunking: {
      term: 'Chunking (Fragmentación)',
      simple:
        'Partir cada documento en fragmentos (chunks) de unos pocos párrafos, conservando de qué documento, versión y página salió cada uno para poder citarlo.',
    },
    Tenant: {
      term: 'Tenant (Inquilino)',
      simple:
        'Cada empresa cliente que comparte tu misma infraestructura (multi-tenant). Sus datos deben quedar aislados: un tenant jamás ve lo de otro.',
    },
    'Caché semántica': {
      term: 'Caché semántica',
      simple:
        'Guarda respuestas ya generadas y devuelve una si llega una pregunta parecida (por Embeddings), sin llamar al LLM. Su clave debe incluir tenant, permisos y versión del corpus.',
    },
    'Conjunto dorado': {
      term: 'Conjunto dorado (Golden set)',
      simple:
        'Examen fijo de preguntas reales con su respuesta verificada y la fuente esperada; se corre en cada cambio para detectar regresiones de calidad.',
    },
    'Prompt Injection': {
      term: 'Prompt Injection (Inyección de instrucciones)',
      simple:
        'Ataque en el que un texto (del usuario o de un documento recuperado) trae instrucciones ocultas para que el LLM ignore las tuyas. Es el riesgo n.º 1 de la lista OWASP para aplicaciones LLM.',
    },
  },
  aliases: {
    LLMs: 'LLM',
    'alucinación': 'Alucinación',
    alucinaciones: 'Alucinación',
    chunking: 'Chunking',
    tenant: 'Tenant',
    tenants: 'Tenant',
    'caché semántica': 'Caché semántica',
    'conjunto dorado': 'Conjunto dorado',
    'prompt injection': 'Prompt Injection',
  },
}

export default ext
