import type { GlossaryExtension } from '../glossary'

/**
 * Términos nuevos de la lección v2 «Privacidad y cumplimiento».
 * `Reglamento de IA`, `Sistema de IA de alto riesgo` y `GPAI` se movieron aquí desde la lección de agentes de IA,
 * que ahora remite a esta lección (va antes en el recorrido).
 */
const ext: GlossaryExtension = {
  entries: {
    'Minimización de datos': {
      term: 'Minimización de datos',
      simple:
        'Principio del RGPD (art. 5.1.c): recoger y guardar solo los datos personales adecuados, pertinentes y limitados a lo necesario para el propósito declarado. El dato que no guardas no se filtra, no hay que borrarlo y no hay que justificarlo.',
    },
    'Base legal': {
      term: 'Base legal (del tratamiento)',
      simple:
        'El motivo jurídico que permite tratar datos personales. El RGPD (art. 6) admite seis: consentimiento, contrato, obligación legal, intereses vitales, misión de interés público e interés legítimo. Cada propósito necesita la suya, y de ella dependen cuánto tiempo guardas el dato y qué derechos aplican.',
    },
    'Seudonimización': {
      term: 'Seudonimización',
      simple:
        'Reemplazar los identificadores directos (nombre, correo) por un código, guardando aparte y protegida la información que permite volver a la persona (RGPD, art. 4.5). Reduce el riesgo, pero los datos siguen siendo personales. No es anonimizar: un hash sin clave de un correo se revierte probando una lista de correos.',
    },
    'Política de retención': {
      term: 'Política de retención (plazo de conservación)',
      simple:
        'Regla escrita que fija cuánto tiempo se guarda cada tipo de dato y qué pasa al vencer (borrar, agregar, anonimizar). El RGPD (art. 5.1.e) exige no conservar datos identificables más de lo necesario para su propósito. Se implementa con TTL, particiones por fecha y reglas de ciclo de vida.',
    },
    'Partición por fecha': {
      term: 'Partición por fecha',
      simple:
        'Dividir una tabla grande en tablas hijas por rango de tiempo (una por día o por mes). Para aplicar la retención se elimina la partición vencida completa (DROP o DETACH), que es mucho más rápido que un DELETE masivo y evita el trabajo extra de VACUUM en PostgreSQL.',
    },
    'Derecho de supresión': {
      term: 'Derecho de supresión («derecho al olvido»)',
      simple:
        'Derecho de una persona a que se borren sus datos personales cuando ya no son necesarios, retira su consentimiento o se opone, entre otros casos (RGPD, art. 17). Hay que responder sin demora indebida y como máximo en un mes, prorrogable dos meses más en casos complejos (art. 12.3). No es absoluto: una obligación legal puede exigir conservar algo.',
    },
    'Crypto-shredding': {
      term: 'Crypto-shredding (borrado criptográfico)',
      simple:
        'Cifrar los datos de cada usuario con una clave propia y, para «borrarlos», destruir esa clave: todas las copias cifradas (réplicas, respaldos, archivos exportados) quedan ilegibles sin tener que tocarlas. Solo protege lo que se cifró con esa clave; lo que se copió en claro hay que borrarlo aparte.',
    },
    KMS: {
      term: 'KMS (servicio de gestión de claves)',
      simple:
        'Servicio que genera, guarda, rota y destruye claves de cifrado, y registra quién las usa. Las claves no salen en claro: la aplicación le pide cifrar o descifrar. Ejemplos: AWS KMS, Google Cloud KMS, Azure Key Vault o HashiCorp Vault.',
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
    'minimización de datos': 'Minimización de datos',
    'minimización': 'Minimización de datos',
    'base legal': 'Base legal',
    'bases legales': 'Base legal',
    'Bases legales': 'Base legal',
    'seudonimización': 'Seudonimización',
    'seudonimizar': 'Seudonimización',
    'seudonimizados': 'Seudonimización',
    pseudonymisation: 'Seudonimización',
    'política de retención': 'Política de retención',
    'políticas de retención': 'Política de retención',
    'plazo de conservación': 'Política de retención',
    'partición por fecha': 'Partición por fecha',
    'particiones por fecha': 'Partición por fecha',
    'Particiones por fecha': 'Partición por fecha',
    'derecho de supresión': 'Derecho de supresión',
    'derecho al olvido': 'Derecho de supresión',
    'Derecho al olvido': 'Derecho de supresión',
    'right to erasure': 'Derecho de supresión',
    'crypto-shredding': 'Crypto-shredding',
    'borrado criptográfico': 'Crypto-shredding',
    'Borrado criptográfico': 'Crypto-shredding',
    'Key Management Service': 'KMS',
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
