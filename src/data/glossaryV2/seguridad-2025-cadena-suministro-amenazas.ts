import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Cadena de suministro': {
      term: 'Cadena de suministro de software (Software Supply Chain)',
      simple:
        'Todo el camino que recorre el código hasta producción: dependencias ajenas, herramientas de build, pipeline, registros de artefactos y despliegue. Un atacante puede entrar por cualquier eslabón sin tocar tu código.',
    },
    'Dependencia transitiva': {
      term: 'Dependencia transitiva',
      simple:
        'Una dependencia de tus dependencias: no la elegiste ni aparece en tu archivo de dependencias, pero se instala y se ejecuta con los mismos permisos que tu aplicación.',
    },
    CVE: {
      term: 'CVE (Common Vulnerabilities and Exposures)',
      simple:
        'Identificador público y único de una vulnerabilidad conocida, por ejemplo CVE-2021-44228 (Log4Shell). Los escáneres comparan tus versiones contra las bases de CVE.',
    },
    SSRF: {
      term: 'SSRF (Server-Side Request Forgery)',
      simple:
        'Ataque en que logras que el servidor haga peticiones a direcciones que eliges tú, por ejemplo a su red interna o a su servicio de metadatos. En OWASP 2025 forma parte de A01.',
    },
    'Modelado de amenazas': {
      term: 'Modelado de amenazas (Threat Modeling)',
      simple:
        'Analizar un diagrama del sistema antes (y durante) su construcción para descubrir qué puede salir mal en seguridad y privacidad, y decidir qué hacer al respecto.',
    },
    STRIDE: {
      term: 'STRIDE',
      simple:
        'Lista de seis categorías de amenaza para recorrer un diseño: suplantación, manipulación, repudio, fuga de información, denegación de servicio y elevación de privilegios.',
    },
    Lockfile: {
      term: 'Lockfile (archivo de bloqueo)',
      simple:
        'Archivo generado (package-lock.json, poetry.lock, go.sum) que fija la versión exacta y el hash de cada dependencia, incluidas las transitivas, para que cada instalación sea idéntica.',
    },
    SBOM: {
      term: 'SBOM (lista de materiales de software)',
      simple:
        'Inventario legible por máquinas (SPDX, CycloneDX) de todos los componentes que contiene un software, con versión, productor, hash y relaciones. Responde «¿usamos este componente vulnerable?».',
    },
    Proveniencia: {
      term: 'Proveniencia (provenance)',
      simple:
        'Registro verificable de cómo se produjo un artefacto: desde qué commit, con qué receta de build y en qué plataforma. Permite rechazar binarios o imágenes fabricados fuera del pipeline.',
    },
    SLSA: {
      term: 'SLSA (Supply-chain Levels for Software Artifacts)',
      simple:
        'Marco de niveles (se pronuncia «salsa») para endurecer la cadena de suministro. En su línea de build: L1 hay proveniencia, L2 la firma una plataforma alojada, L3 el build está aislado y endurecido.',
    },
    Sigstore: {
      term: 'Sigstore (cosign)',
      simple:
        'Proyecto abierto para firmar artefactos sin custodiar llaves de larga vida: cosign firma con una llave efímera ligada a una identidad OIDC y anota la firma en un registro público de transparencia.',
    },
    'Fail closed': {
      term: 'Fail closed / fail open (fallar cerrado / abierto)',
      simple:
        'Qué hace un control cuando no puede decidir (timeout, excepción): fail closed niega por defecto; fail open deja pasar. Las decisiones de seguridad deben fallar cerradas.',
    },
    'Criptografía post-cuántica': {
      term: 'Criptografía post-cuántica (PQC)',
      simple:
        'Algoritmos diseñados para resistir también a un computador cuántico, que rompería RSA y las curvas elípticas actuales. Protege contra «cosechar ahora, descifrar después».',
    },
    'ML-KEM': {
      term: 'ML-KEM (FIPS 203)',
      simple:
        'Mecanismo de encapsulamiento de llaves post-cuántico basado en retículos, estandarizado por NIST en agosto de 2024. En TLS 1.3 se usa en modo híbrido junto con X25519 (X25519MLKEM768).',
    },
    'Agilidad criptográfica': {
      term: 'Agilidad criptográfica (crypto agility)',
      simple:
        'Capacidad de cambiar un algoritmo criptográfico por configuración, sin reescribir el sistema. Requiere saber dónde se usa cada algoritmo (inventario criptográfico).',
    },
  },
  aliases: {
    'cadena de suministro': 'Cadena de suministro',
    'Software Supply Chain': 'Cadena de suministro',
    'supply chain': 'Cadena de suministro',
    'dependencia transitiva': 'Dependencia transitiva',
    'dependencias transitivas': 'Dependencia transitiva',
    'Dependencias transitivas': 'Dependencia transitiva',
    CVEs: 'CVE',
    'modelado de amenazas': 'Modelado de amenazas',
    'Threat Modeling': 'Modelado de amenazas',
    'threat modeling': 'Modelado de amenazas',
    lockfile: 'Lockfile',
    lockfiles: 'Lockfile',
    Lockfiles: 'Lockfile',
    SBOMs: 'SBOM',
    proveniencia: 'Proveniencia',
    provenance: 'Proveniencia',
    cosign: 'Sigstore',
    'fail closed': 'Fail closed',
    'Fail open': 'Fail closed',
    'fail open': 'Fail closed',
    'criptografía post-cuántica': 'Criptografía post-cuántica',
    PQC: 'Criptografía post-cuántica',
    'agilidad criptográfica': 'Agilidad criptográfica',
    'crypto agility': 'Agilidad criptográfica',
  },
}

export default ext
