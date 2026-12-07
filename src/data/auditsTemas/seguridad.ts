import type { AiAuditCase } from '../challenges'

/**
 * Auditorías del tema Seguridad 2025 (lección seguridad-2025-cadena-suministro-amenazas).
 * Fuentes verificadas (diciembre de 2026):
 * - OWASP Top 10:2025, A03 Software Supply Chain Failures y A10 Mishandling of Exceptional Conditions
 *   (24 CWE, entre ellos CWE-636 «Not Failing Securely ('Failing Open')» y CWE-209).
 * - CVE-2025-30066 (OSV, 2025): los tags v1–v45.0.7 de tj-actions/changed-files se reapuntaron a un commit
 *   malicioso que dejaba secretos en los logs; CISA, alerta del 18 de marzo de 2025.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-ci-acciones-mutables',
    number: 7,
    title: '7. Pipeline de publicación que ejecuta código que puede cambiar solo',
    difficulty: 'Intermedio',
    context: 'La IA generó este workflow de GitHub Actions para publicar la librería en npm al crear un tag:',
    aiCode: `name: release
on: { push: { tags: ['v*'] } }
permissions: write-all
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: acme-tools/setup-cli@v2   # ⚠️ "v2 siempre trae la última estable"
      - run: curl -sSL https://get.acme-tools.dev/install.sh | bash
      - run: npm install && npm run build
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}`,
    question: '¿Qué riesgo de OWASP A03:2025 (Software Supply Chain Failures) introduce este pipeline?',
    options: [
      'Ninguno grave: un tag como `@v2` sigue SemVer, así que solo puede recibir parches compatibles y revisados.',
      'Ejecuta código que puede cambiar sin que cambie tu repo (un tag mutable, un script remoto sin verificar y `npm install`), con permisos de escritura y el `NPM_TOKEN` a su alcance.',
      'Solo es un problema de velocidad: `curl | bash` descarga el instalador en cada build; basta con cachearlo.',
    ],
    correctIndex: 1,
    whyItFails:
      'Un tag de Git se puede reapuntar a otro commit: en marzo de 2025 los tags v1–v45.0.7 de `tj-actions/changed-files` se movieron a código malicioso que volcaba secretos en los logs (CVE-2025-30066). Lo mismo vale para un script remoto que nadie verifica: tu pipeline ejecuta lo que el tercero publique hoy, con `write-all` y el token de npm.',
    correctFix:
      'Fijar cada acción por su SHA completo de commit (con la versión en un comentario y Renovate o Dependabot para proponer actualizaciones), descargar el CLI en una versión fija y verificar su checksum o firma (cosign) antes de ejecutarlo, instalar con `npm ci` desde el lockfile y reducir `permissions` al mínimo (`contents: read`).',
    verificationProof:
      'Un check en CI que rechace toda referencia `uses:` que no sea un SHA de 40 caracteres debe fallar con la versión original y pasar con la corregida; además, alterar un byte del binario descargado debe detener el job en la verificación de checksum antes de ejecutarlo.',
  },
  {
    id: 'audit-authz-falla-abierta',
    number: 8,
    title: '8. Middleware de autorización que abre la puerta cuando algo falla',
    difficulty: 'Avanzado',
    context: 'La IA propuso este middleware de Express que consulta un servicio de políticas antes de cada ruta de facturas:',
    aiCode: `export async function requirePermission(req, res, next) {
  try {
    const decision = await policyClient.check(
      { userId: req.user.id, action: req.method, resource: req.path },
      { timeoutMs: 200 },
    )
    if (decision.allow === false) {
      return res.status(403).json({ error: 'Prohibido' })
    }
    return next()
  } catch (err) {
    logger.warn({ err }, 'policy-service no disponible')
    return next() // ⚠️ degradación elegante: no bloquear a los usuarios
  }
}`,
    question: '¿Qué ocurre si el servicio de políticas se cae, tarda más de 200 ms o responde `{}` por un cambio de esquema?',
    options: [
      'Nada grave: es degradación elegante (Graceful degradation), la práctica recomendada para no perder disponibilidad.',
      'El único defecto es el timeout: con `timeoutMs: 5000` el middleware sería seguro.',
      'Falla abierto (CWE-636, OWASP A10:2025): el `catch` llama a `next()` y la condición `allow === false` deja pasar `{}` o `undefined`, así que cualquier fallo del servicio concede acceso.',
    ],
    correctIndex: 2,
    whyItFails:
      'Una decisión de seguridad nunca debe resolverse a favor del acceso ante la duda. Aquí hay dos caminos abiertos: la excepción o el timeout (atrapados y convertidos en `next()`) y la respuesta sin campo `allow`, que no es `false`. Un atacante que sature el servicio de políticas obtiene acceso a todas las facturas.',
    correctFix:
      'Permitir solo con `decision?.allow === true` y, en cualquier otro caso o excepción, responder `503` con un mensaje genérico y un id de error (el detalle solo en los logs). Para que «cerrado» no signifique «caído», dar redundancia al servicio de políticas en vez de abrir la puerta.',
    verificationProof:
      'Tests con el cliente simulado: timeout → `503` sin llamar al handler; respuesta `{}` → `403` o `503`; `{ allow: true }` → `200`. Además, una prueba de caos que apague el servicio de políticas debe dar 0 accesos concedidos.',
  },
]

export default audits
