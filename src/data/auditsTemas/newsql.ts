import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «NewSQL y SQL distribuido» (lección `newsql-sql-distribuido`).
 * Fuentes verificadas (consultadas en diciembre de 2026):
 * - Cockroach Labs, «Transaction Retry Error Reference» (docs de CockroachDB):
 *   https://docs.cockroachlabs.com/docs/stable/transaction-retry-error-reference
 *   Todos los errores de reintento usan SQLSTATE 40001; con SERIALIZABLE (por defecto) la base reintenta por dentro
 *   cuando puede, pero una transacción de varias sentencias que no va en un solo lote no se puede reintentar sola.
 * - Cockroach Labs, «Transaction Layer»: SERIALIZABLE por defecto; reintento cuando una lectura cae en la incertidumbre
 *   del reloj. https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer
 * - AWS, «Concurrency control in Aurora DSQL» (2025): control optimista; el conflicto se detecta al confirmar y
 *   devuelve SQLSTATE 40001 (OC000); recomienda lógica de reintento e idempotencia.
 *   https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-newsql-reintento-40001',
    number: 20,
    title: '20. Transferencia en CockroachDB que no reintenta el error 40001',
    difficulty: 'Avanzado',
    context: 'La IA generó esta función de transferencia para la API de pagos, que corre sobre CockroachDB:',
    aiCode: `export async function transferir(de: string, a: string, monto: number) {
  const c = await pool.connect() // node-postgres contra CockroachDB
  try {
    await c.query('BEGIN')
    const { rows } = await c.query('SELECT saldo FROM cuentas WHERE id = $1', [de])
    if (rows[0].saldo < monto) throw new Error('Saldo insuficiente')
    await c.query('UPDATE cuentas SET saldo = saldo - $1 WHERE id = $2', [monto, de])
    await c.query('UPDATE cuentas SET saldo = saldo + $1 WHERE id = $2', [monto, a])
    await c.query('COMMIT')
  } catch (err) {
    await c.query('ROLLBACK')
    throw err // ⚠️ todo error se trata igual
  } finally {
    c.release()
  }
}`,
    question:
      'En el cierre de mes, con muchas transferencias sobre las mismas cuentas, alrededor de 3 de cada 100 llamadas terminan en HTTP 500 con «restart transaction ... (SQLSTATE 40001)». ¿Qué está pasando y cómo se corrige?',
    options: [
      'El clúster está perdiendo la mayoría de Raft en algún rango: hay que agregar nodos hasta que el error desaparezca.',
      'Bajar toda la base a READ COMMITTED: los errores desaparecen y, como el código ya revisa el saldo, el resultado es el mismo.',
      'El 40001 es la señal normal de un conflicto bajo SERIALIZABLE: la base abortó una transacción para no romper la consistencia y el cliente debe repetirla completa, desde el BEGIN, con un límite de intentos.',
    ],
    correctIndex: 2,
    whyItFails:
      'CockroachDB ejecuta SERIALIZABLE por defecto y, cuando dos transacciones chocan y no puede reintentar por dentro (aquí son varias sentencias en viajes separados), devuelve un error de reintento con SQLSTATE 40001. El código lo trata como una falla definitiva: el usuario ve un 500 por una transferencia que habría funcionado al segundo intento. Bajar el aislamiento no es gratis: sin bloquear la fila (`SELECT ... FOR UPDATE`), dos transferencias pueden leer el mismo saldo, pasar ambas la revisión y dejarlo negativo.',
    correctFix:
      'Envolver la transacción en un ciclo de reintento: si `err.code === \'40001\'`, hacer ROLLBACK y repetir TODO desde el BEGIN (incluida la lectura del saldo), con un máximo de intentos (p. ej. 5) y una espera exponencial con jitter; cualquier otro error se propaga. Mejor aún, usar el helper de transacciones reintentables del driver o enviar las sentencias en un solo lote para que la base pueda reintentar sola. La API externa debe aceptar una Idempotency-Key para que el reintento del cliente HTTP no duplique la transferencia.',
    verificationProof:
      'Una prueba de carga con 50 transferencias concurrentes entre las mismas 2 cuentas: antes del arreglo aparecen 500 con 40001; después, 0 errores 40001 llegan al cliente, la métrica de reintentos sube y la suma de los dos saldos es idéntica antes y después de la prueba.',
  },
]

export default audits
