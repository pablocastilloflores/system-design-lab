import type { GlossaryExtension } from '../glossary'

/**
 * Términos nuevos de la lección v2 «Privacidad y cumplimiento».
 * `Reglamento de IA`, `Sistema de IA de alto riesgo` y `GPAI` volvieron a la lección de agentes de IA (va después,
 * cuando el alumno ya sabe qué es un modelo de lenguaje): sus entradas viven en glossaryV2/agentes-ia-mcp-ejecucion-durable.ts.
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
  },
}

export default ext
