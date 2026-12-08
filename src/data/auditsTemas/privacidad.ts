import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Privacidad y cumplimiento» (lección `privacidad-cumplimiento`), con el vocabulario de la lección
 * (seudonimización, derecho de supresión, crypto-shredding) y el de `autenticacion-autorizacion` (Salt, diccionario).
 * Fuentes verificadas (consultadas en diciembre de 2026):
 * - RGPD, Reglamento (UE) 2016/679: art. 4.5 (seudonimización), art. 17 (supresión), considerando 26 (los datos
 *   seudonimizados siguen siendo personales). https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng
 * - EDPB, «Guidelines 01/2025 on Pseudonymisation» (enero 2025): si los datos se pueden volver a vincular a una
 *   persona, siguen siendo datos personales.
 *   https://edpb.europa.eu/news/news/2025/edpb-adopts-pseudonymisation-guidelines-and-paves-way-improve-cooperation_en
 * - EDPB, informe CEF 2025 sobre el derecho de supresión (feb. 2026): algunas organizaciones usan técnicas de
 *   anonimización ineficaces como alternativa al borrado.
 *   https://www.edpb.europa.eu/system/files/2026-02/edpb_cef-report_2025_right-to-erasure_en.pdf
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-supresion-hash-email',
    number: 21,
    title: '21. «Borrar mi cuenta» que anonimiza con SHA-256 del correo',
    difficulty: 'Intermedio',
    context:
      'La IA generó este endpoint de «borrar mi cuenta» que, para no perder las métricas de ventas, «anonimiza» al cliente en la tabla de analítica en vez de borrar sus filas:',
    aiCode: `// DELETE /api/me: derecho de supresión (RGPD, art. 17)
app.delete('/api/me', requireSession, async (req, res) => {
  const { id, email } = req.user;
  await db.tx(async (t) => {
    // ⚠️ Conservamos las métricas, pero ya sin datos personales
    const anonId = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
    await t.query('UPDATE ventas_analitica SET cliente = $1 WHERE cliente = $2', [anonId, email]);
    await t.query('DELETE FROM usuarios WHERE id = $1', [id]);
  });
  await redis.del(\`user:\${id}\`, \`sess:\${req.sessionId}\`);
  res.status(204).end();
});`,
    question:
      'El equipo de datos afirma que, tras este endpoint, ventas_analitica «ya no tiene datos personales» de quien borró su cuenta. ¿Qué es lo más grave?',
    options: [
      'Nada grave: SHA-256 es una función irreversible, así que el valor guardado ya no identifica a nadie y la tabla queda fuera del RGPD.',
      'El hash sin clave de un correo es reversible por diccionario: con una lista de correos (otra tabla, una filtración, el CRM) basta calcular SHA-256 de cada uno y comparar. Es seudonimización, no anonimización: el dato sigue siendo personal y la supresión no se cumplió.',
      'El problema es el rendimiento: el UPDATE sobre ventas_analitica sin índice en cliente bloquea la tabla durante la transacción; hay que hacerlo en lotes fuera de la transacción del DELETE.',
    ],
    correctIndex: 1,
    whyItFails:
      'Un hash sin Salt ni clave es determinista: el mismo correo da siempre el mismo valor, así que cualquiera con una lista de correos los re-identifica en segundos (el mismo ataque de diccionario de las contraseñas) y además puede cruzar ese valor con cualquier otro sistema que use el mismo hash. El RGPD (considerando 26) y la EDPB (directrices 01/2025) tratan esos datos como personales, así que la persona sigue en la tabla pese al 204.',
    correctFix:
      'Para métricas, borrar el identificador: poner cliente en NULL o agregar las ventas en cifras por día sin ningún id antes de borrar las filas. Si la analítica necesita unir compras de clientes activos, usar HMAC con una clave secreta en un KMS (seudonimización real), y al suprimir borrar o anular también esas filas, o cifrarlas con una clave por usuario y destruirla (crypto-shredding).',
    verificationProof:
      'Una prueba de integración crea un usuario, registra compras, llama DELETE /api/me y luego intenta re-identificarlo: calcula SHA-256 de una lista de correos que incluye el suyo y busca coincidencias en ventas_analitica. Debe encontrar 0 coincidencias, y la suma total de ventas del día debe seguir igual.',
  },
]

export default audits
