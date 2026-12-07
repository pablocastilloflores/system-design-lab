import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla del tema Seguridad 2025 (lección seguridad-2025-cadena-suministro-amenazas).
 * Fuentes verificadas (diciembre de 2026): OWASP Top 10:2025 (introducción, A03 y A10); GitHub Actions
 * (tags reapuntados en CVE-2025-30066, 2025); CISA 2026 Minimum Elements for an SBOM (7 elementos de 2021
 * + 10 nuevos = 17); slsa.dev (v1.2 vigente); Sigstore/cosign; NIST FIPS 203 (2024) y NIST IR 8547 final (2026).
 */
const section: ReferenceSection = {
  id: 'seguridad-2025-cadena-suministro',
  category: 'Seguridad 2025',
  title: '9. Seguridad 2025: OWASP, Cadena de Suministro y Post-cuántica',
  subtitle:
    'Basada en el OWASP Top 10:2025 y en guías vigentes de CISA (2026), SLSA v1.2, Sigstore y NIST (FIPS 203, 2024; IR 8547, 2026).',
  headers: ['Concepto', 'Cuándo usarlo / qué cubre', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'OWASP Top 10:2025',
      brief: 'Ranking de los riesgos más importantes de aplicaciones web, agrupados por causa raíz.',
      cells: [
        'Priorizar esfuerzo; nuevas A03 y A10, SSRF ahora dentro de A01 Broken Access Control',
        'Es un documento de concienciación, no una checklist: para requisitos verificables usa ASVS',
      ],
    },
    {
      term: 'A03 Software Supply Chain Failures',
      brief: 'Fallas porque una dependencia, la herramienta de build o la distribución fue comprometida.',
      cells: [
        'Dependencias, acciones de CI, instaladores remotos y registros de paquetes',
        'Lockfile + npm ci y acciones fijadas por SHA completo: un tag como @v2 puede reapuntarse',
      ],
    },
    {
      term: 'Modelado de amenazas (4 preguntas + STRIDE)',
      brief: 'Analizar el diagrama del sistema antes de codificar para descubrir qué puede salir mal.',
      cells: [
        'Endpoint nuevo, proveedor externo, datos personales, pagos o agente con herramientas',
        'Trampa: un PDF único; revísalo al cambiar el diseño y vuelve cada hallazgo una tarea',
      ],
    },
    {
      term: 'SBOM (SPDX / CycloneDX)',
      brief: 'Inventario legible por máquinas de todos los componentes que contiene tu software.',
      cells: [
        'Responder «¿usamos este componente vulnerable?» con una consulta, no servidor por servidor',
        'CISA (2026): 17 elementos mínimos, entre ellos hash, licencia y firma del autor',
      ],
    },
    {
      term: 'Proveniencia SLSA v1.2',
      brief: 'Registro verificable de desde qué commit, con qué receta y en qué plataforma salió un artefacto.',
      cells: [
        'Rechazar binarios o imágenes fabricados fuera del pipeline oficial',
        'Build L2: la firma una plataforma alojada; L3: build aislado sin acceso a las llaves',
      ],
    },
    {
      term: 'Firma con Sigstore (cosign)',
      brief: 'Firmar artefactos con llaves de un solo uso ligadas a la identidad OIDC del pipeline.',
      cells: [
        'Control de admisión que solo despliega imágenes firmadas por TU pipeline',
        'Trampa: aceptar cualquier firma; exige --certificate-identity y --certificate-oidc-issuer',
      ],
    },
    {
      term: 'Fail closed (A10:2025)',
      brief: 'Ante un timeout o excepción, un control de seguridad niega en vez de dejar pasar.',
      cells: [
        'Autorizar, verificar firmas o tokens y validar pagos',
        'Nunca catch → permitir (CWE-636); responde 503 genérico + id y suma redundancia',
      ],
    },
    {
      term: 'ML-KEM híbrido (X25519MLKEM768)',
      brief: 'Intercambio de llaves TLS 1.3 que combina X25519 con ML-KEM (FIPS 203), resistente a cuántica.',
      cells: [
        'Datos que deben seguir secretos años: frena «cosechar ahora, descifrar después»',
        'Usa el híbrido de una librería TLS mantenida; NIST IR 8547: RSA/ECC prohibidos tras 2035',
      ],
    },
  ],
}

export default section
